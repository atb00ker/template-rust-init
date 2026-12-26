import {
  createVault,
  DeviceKey,
  findPasswordSlot,
  generateIdentity,
  generateKeys,
  type Header,
  isVaultError,
  type Keys,
  loadVault,
  type Memory,
  memoryPlace,
  open,
  standing,
} from "@account-vault";
import {
  authRoutes,
  createVaultRequestSchema,
  openVaultBodySchema,
  openVaultRequestSchema,
  type SignInResponse,
  userBodySchema,
  vaultBodySchema,
  vaultNextBodySchema,
  vaultServerBodySchema,
} from "@rsauth/contracts";
import { AccountError, accountRequest, accountServer } from "@web/account/request";
import { z } from "zod";

export type VaultStatus =
  { kind: "ready"; keys: Keys } | { kind: "locked"; stalePassword: boolean };

const vaultMemory = z.object({
  kid: z.string(),
  epoch: z.number().int().positive(),
  verifier: z.string(),
  access: z.enum(["server", "only_my_devices"]),
});

function readMemory(place: string): Memory {
  const saved = localStorage.getItem(place);
  return saved === null ? null : vaultMemory.parse(JSON.parse(saved));
}

function header(body: unknown): Header {
  const data = vaultBodySchema.parse(body).data;
  return { ...data, slots: data.slots.map((slot) => ({ ...slot, wrap: slot.wrap ?? "" })) };
}

function bytes(value: string) {
  return Uint8Array.from(atob(value.replaceAll("-", "+").replaceAll("_", "/")), (char) =>
    char.charCodeAt(0)
  );
}

type VaultEndpoint = (path: string, body?: unknown) => Promise<unknown>;

async function readHeader(request: VaultEndpoint): Promise<Header | null> {
  try {
    return header(await request(authRoutes.vault));
  } catch (error) {
    if (error instanceof AccountError && error.code === "VAULT_MISSING") return null;
    throw error;
  }
}

async function makeAccountVault(request: VaultEndpoint, account: string, memory: Memory) {
  const [next, server] = await Promise.all([
    request(authRoutes.vaultNext),
    request(authRoutes.vaultServer),
  ]);
  const epoch = Math.max(vaultNextBodySchema.parse(next).data.epoch, (memory?.epoch ?? 0) + 1);
  const keys = generateKeys();
  const body = createVaultRequestSchema.parse(
    createVault(
      keys,
      generateIdentity(account),
      [],
      vaultServerBodySchema.parse(server).data.publicKey,
      epoch
    )
  );
  try {
    return { current: header(await request(authRoutes.vault, body)), keys };
  } catch (error) {
    if (
      !(error instanceof AccountError) ||
      !["VAULT_EXISTS", "VAULT_CONFLICT"].includes(error.code ?? "")
    )
      throw error;
    return { current: await readHeader(request), keys: null };
  }
}

async function openServerVault(
  request: VaultEndpoint,
  account: string,
  current: Header,
  memory: Memory
) {
  const device = new DeviceKey();
  try {
    const body = openVaultRequestSchema.parse({ deviceKey: device.publicKey() });
    const sealed = openVaultBodySchema.parse(await request(authRoutes.openVault, body)).data.sealed;
    return device.open(memory, current, account, sealed);
  } finally {
    device.free();
  }
}

function openPasswordVault(current: Header, memory: Memory, exportKey: string | undefined) {
  const slot = findPasswordSlot(current);
  if (!slot || slot.stale || !exportKey) return { keys: null, stalePassword: slot?.stale ?? false };
  try {
    return {
      keys: open(
        current,
        slot.id,
        { kind: "password", exportKey: bytes(exportKey) },
        memory?.epoch ?? null
      ),
      stalePassword: false,
    };
  } catch (error) {
    if (isVaultError(error, "StalePassword")) return { keys: null, stalePassword: true };
    throw error;
  }
}

export async function openAccountVault(
  session: SignInResponse,
  exportKey: string | undefined,
  signal: AbortSignal
): Promise<VaultStatus> {
  const request: VaultEndpoint = async (path, body) =>
    (await accountRequest(path, { body, token: session.token, signal })).body;
  const account = userBodySchema.parse(await request(authRoutes.me)).data;
  await loadVault();
  const place = `account-vault:${memoryPlace(accountServer(), account.username)}`;
  const memory = readMemory(place);
  let current = await readHeader(request);
  let keys: Keys | null = null;
  if (standing(null, memory, current).standing === "create") {
    ({ current, keys } = await makeAccountVault(request, account.id, memory));
  }
  if (!current) throw new Error("Vault state unavailable.");

  const status = standing(keys, memory, current);
  if (status.standing === "ask_server") {
    keys = await openServerVault(request, account.id, current, memory);
  }
  if (status.standing === "locked") {
    const unlocked = openPasswordVault(current, memory, exportKey);
    if (!unlocked.keys) return { kind: "locked", stalePassword: unlocked.stalePassword };
    keys = unlocked.keys;
  }
  if (!keys) throw new Error("Vault state unavailable.");
  const ready = standing(keys, memory, current);
  if (ready.standing !== "ready") throw new Error("Vault key unavailable.");
  if (ready.memory && !signal.aborted) localStorage.setItem(place, JSON.stringify(ready.memory));
  return { kind: "ready", keys };
}
