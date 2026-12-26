import { authRoutes, type SignInResponse } from "@rsauth/contracts";
import { AccountCard, AccountProblem, useAccountAction } from "@web/account/controls";
import { accountPath } from "@web/account/paths";
import { AccountError, accountRequest } from "@web/account/request";
import { openAccountVault, type VaultStatus } from "@web/account/vault";
import Button from "@web/components/Button/Button";
import { createContext, type ReactNode, useContext, useState } from "react";
import { Navigate } from "react-router-dom";

type AccountSession = {
  session: SignInResponse;
  vault?: VaultStatus;
};

const AccountContext = createContext<{
  account: AccountSession | null;
  accept: (
    session: SignInResponse,
    exportKey: string | undefined,
    signal: AbortSignal
  ) => Promise<void>;
  forget: () => void;
} | null>(null);

export function AccountProvider({ children }: { children: ReactNode }) {
  const [account, setAccount] = useState<AccountSession | null>(null);
  const accept = async (
    session: SignInResponse,
    exportKey: string | undefined,
    signal: AbortSignal
  ) => {
    let vault: VaultStatus | undefined;
    if (!session.user.pending) {
      try {
        vault = await openAccountVault(session, exportKey, signal);
      } catch (error) {
        if (error instanceof AccountError && error.code === "UNAUTHORIZED") throw error;
      }
    }
    if (!signal.aborted) setAccount({ session, vault });
  };
  return (
    <AccountContext.Provider value={{ account, accept, forget: () => setAccount(null) }}>
      {children}
    </AccountContext.Provider>
  );
}

export function useAccount() {
  const state = useContext(AccountContext);
  if (!state) throw new Error("Missing AccountProvider.");
  return state;
}

function VaultAccessMessage({ account }: { account: AccountSession }) {
  const { session, vault } = account;
  if (session.user.pending) return <p>Your account is waiting for administrator approval.</p>;
  if (!vault)
    return (
      <p>
        You're signed in. Your encrypted data could not be opened. Try again when the vault is
        available.
      </p>
    );
  return (
    <p>
      You're signed in. Open encrypted data on an existing unlocked device or with another valid
      unlock method.
      {vault.kind === "locked" && vault.stalePassword
        ? " Replace the old password unlock after you open the vault."
        : ""}
    </p>
  );
}

export function AccountGate({ children }: { children: ReactNode }) {
  const { account, accept, forget } = useAccount();
  const action = useAccountAction();
  if (!account) return <Navigate to={accountPath.signIn} replace />;
  const { session, vault } = account;

  const logout = () =>
    action.run(async (signal) => {
      try {
        await accountRequest(authRoutes.logout, { method: "POST", token: session.token, signal });
      } catch (error) {
        if (!(error instanceof AccountError && error.code === "UNAUTHORIZED")) throw error;
      }
      forget();
    });
  const signOut = (
    <Button disabled={action.pending} onClick={() => void logout()}>
      Sign Out
    </Button>
  );

  if (session.user.pending || !vault || vault.kind === "locked") {
    return (
      <AccountCard title={session.user.pending ? "Approval Pending" : "Encrypted Data"}>
        <div className="space-y-4">
          <VaultAccessMessage account={account} />
          <AccountProblem message={action.error} />
          <div className="flex flex-wrap gap-3">
            {!session.user.pending && !vault && (
              <Button
                variant="white"
                disabled={action.pending}
                onClick={() => void action.run((signal) => accept(session, undefined, signal))}
              >
                Try Again
              </Button>
            )}
            {signOut}
          </div>
        </div>
      </AccountCard>
    );
  }
  return (
    <>
      <div className="mx-auto flex max-w-md flex-wrap items-center justify-between gap-3">
        <p>
          Signed in as <strong>{session.user.displayName}</strong>
        </p>
        {signOut}
      </div>
      <AccountProblem message={action.error} />
      {children}
    </>
  );
}
