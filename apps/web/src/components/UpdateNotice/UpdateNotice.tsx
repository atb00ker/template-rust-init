import Button from "@web/components/Button/Button";
import { useOutdated } from "@web/pwa/release";
import { type FC, useState } from "react";

/** Offers a reload to a page that has been open since before an update. It never reloads by itself. */
export const UpdateNotice: FC = () => {
  const outdated = useOutdated();
  const [dismissed, setDismissed] = useState(false);

  return (
    <div role="status" className="fixed inset-x-4 bottom-4 z-50 flex justify-center">
      {outdated && !dismissed && (
        <div className="flex flex-wrap items-center gap-3 rounded-md bg-slate-900 px-4 py-3 text-sm text-white shadow-lg">
          <span>A new version is ready.</span>
          <Button onClick={() => window.location.reload()}>Reload</Button>
          <Button variant="white" onClick={() => setDismissed(true)}>
            Later
          </Button>
        </div>
      )}
    </div>
  );
};
