import { AccountCard } from "@web/account/controls";
import { returnToSignIn } from "@web/account/oidc";
import { accountPath } from "@web/account/paths";
import { RecoveryPage } from "@web/account/recovery";
import { SignInPage } from "@web/account/sign-in";
import { useEffect } from "react";
import { Link, Route, Routes } from "react-router-dom";

export { accountPath };

function ProviderCallback() {
  useEffect(() => {
    returnToSignIn();
  }, []);
  return (
    <AccountCard title="Return to Sign In">
      <p>Return to your original sign-in window to finish.</p>
      <Link to={accountPath.signIn} className="mt-4 inline-block text-blue-800 underline">
        Back to Sign In
      </Link>
    </AccountCard>
  );
}

export function AccountPages() {
  return (
    <Routes>
      <Route path="sign-in" element={<SignInPage />} />
      <Route path="recover" element={<RecoveryPage />} />
      <Route path="enroll" element={<RecoveryPage administrator />} />
      <Route path="email" element={<SignInPage fromEmail />} />
      <Route path="callback" element={<ProviderCallback />} />
      <Route
        path="*"
        element={
          <AccountCard title="Page Not Found">
            <Link to={accountPath.signIn}>Back to Sign In</Link>
          </AccountCard>
        }
      />
    </Routes>
  );
}
