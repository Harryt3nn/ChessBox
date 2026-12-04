/*apps/desktop/src/components/logIn.tsx*/


import { useEffect, useRef, useState } from "react";
import privacyText from "../../../../documentation/PRIVACY.md?raw";
import termsText from "../../../../documentation/TERMS.md?raw";
import { usernameSchema, passwordSchema, emailSchema, loginInputSchema, codeSchema } from "@chessbox/shared";
import { TRPCClientError } from "@trpc/client";
import toast from "react-hot-toast";
import { trpc, adoptToken } from '../trpc'
import { accountError, TOKEN_NOT_SAVED } from "../account/forms";
import { readableMarkdown } from "../account/legal";
import styles from "./logIn.module.css";
import type { inferRouterOutputs } from '@trpc/server';
import type { AppRouter } from '@chessbox/shared/router';

type RouterOutput = inferRouterOutputs<AppRouter>;
type User = RouterOutput["auth"]["me"];

type Mode = "login" | "register" | "verify" | "forgot" | "reset";

const TITLE: Record<Mode, string> = {
  login: "Sign into ChessBox",
  register: "Create your ChessBox account",
  verify: "Check your email",
  forgot: "Reset your password",
  reset: "Choose a new password",
};

// [idle, while waiting]
const SUBMIT: Record<Mode, [string, string]> = {
  login: ["Log In", "Signing in..."],
  register: ["Sign Up", "Creating account..."],
  verify: ["Verify", "Checking..."],
  forgot: ["Send code", "Sending..."],
  reset: ["Change password", "Saving..."],
};

type Field = "username" | "email" | "code" | "password" | "confirmPassword";

// R7 (D66): sign-up and forgot password both finish with a 6-digit code from the email
export function LogIn({ onSuccess }: { onSuccess: (user: User) => void }) {
  const [mode, setMode] = useState<Mode>("login");
  const [legal, setLegal] = useState<string | null>(null);

  const [username, setUsername] = useState("");
  const [email, setEmail] = useState("");
  const [code, setCode] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");

  const [errors, setErrors] = useState<Partial<Record<Field, string>>>({});
  const [notice, setNotice] = useState<string | null>(null);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const shows = (field: Field) => ({
    username: mode === "login" || mode === "register",
    email: mode === "register" || mode === "verify" || mode === "forgot",
    code: mode === "verify" || mode === "reset",
    password: mode === "login" || mode === "register" || mode === "reset",
    confirmPassword: mode === "register" || mode === "reset",
  })[field];

  function validate() {
    // signing in only checks the shape, like the server: holding it to the sign-up rules would lock out
    // accounts made before those rules were tightened
    const login = loginInputSchema.shape;
    const newErrors: typeof errors = {};
    const check = (field: Field, result: { success: boolean; error?: { issues: { message: string }[] } }) => {
      if (shows(field) && !result.success) newErrors[field] = result.error?.issues[0].message;
    };
    check("username", (mode === "login" ? login.username : usernameSchema).safeParse(username));
    check("email", emailSchema.safeParse(email));
    check("code", codeSchema.safeParse(code));
    check("password", (mode === "login" ? login.password : passwordSchema).safeParse(password));
    if (shows("confirmPassword") && password !== confirmPassword) newErrors.confirmPassword = "Passwords do not match";

    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  }

  function go(next: Mode, message: string | null = null) {
    setMode(next);
    setNotice(message);
    setErrors({});
    setSubmitError(null);
    setCode("");
    setPassword("");
    setConfirmPassword("");
  }

  async function finishSignIn(token: string) {
    const { saved } = await adoptToken(token);
    if (!saved) toast.error(`Signed in, ${TOKEN_NOT_SAVED}`, { duration: 8000 });
    onSuccess(await trpc.auth.me.query());
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!validate()) return;

    setSubmitError(null);
    setSubmitting(true);
    try {
      if (mode === "login") {
        await finishSignIn((await trpc.auth.login.mutate({ username, password })).token);
      } else if (mode === "register") {
        const result = await trpc.auth.register.mutate({ username, email, password });
        setEmail(result.email);
        go("verify", `We sent a 6-digit code to ${result.email}. It expires in 15 minutes.`);
      } else if (mode === "verify") {
        await finishSignIn((await trpc.auth.verifyEmail.mutate({ email, code })).token);
      } else if (mode === "forgot") {
        await trpc.auth.sendCode.mutate({ email, purpose: "reset" });
        go("reset", `If ${email} has a ChessBox account, a code is on its way. It expires in 15 minutes.`);
      } else {
        await trpc.auth.resetPassword.mutate({ email, code, newPassword: password });
        toast.success("Password changed. Sign in with your new password.");
        go("login");
      }
    } catch (err) {
      // the right password on an unverified account: the code screen takes it from here
      if (mode === "login" && err instanceof TRPCClientError && err.data?.code === "FORBIDDEN") {
        go("verify", "Verify your email first: enter the code we emailed you, or send a new one.");
      } else {
        setSubmitError(accountError(err, "Something went wrong. Try again."));
      }
    } finally {
      setSubmitting(false);
    }
  }

  async function sendNewCode() {
    const purpose = mode === "verify" ? "verify" : "reset";
    if (!emailSchema.safeParse(email).success) return setErrors({ email: "Enter the email you signed up with" });
    setSubmitError(null);
    try {
      await trpc.auth.sendCode.mutate({ email, purpose });
      setNotice(`A new code is on its way to ${email}.`);
    } catch (err) {
      setSubmitError(accountError(err, "Couldn't send a new code."));
    }
  }

  return (
    <div className={styles.modalBackdrop}>
      <div className={styles.modalWindow}>
        <h2>{TITLE[mode]}</h2>

        <form onSubmit={handleSubmit}>
          {notice && <p className={styles.notice} role="status">{notice}</p>}

          {shows("username") && (
            <>
              <label htmlFor="username">Username</label>
              <input id="username" type="text" name="username" value={username}
                onChange={(e) => setUsername(e.target.value)} autoComplete="username" required />
              {errors.username && <p className={styles.error}>{errors.username}</p>}
            </>
          )}

          {shows("email") && (
            <>
              <label htmlFor="email">Email</label>
              <input id="email" type="email" name="email" value={email}
                onChange={(e) => setEmail(e.target.value)} autoComplete="email" required />
              {errors.email && <p className={styles.error}>{errors.email}</p>}
            </>
          )}

          {shows("code") && (
            <>
              <label htmlFor="code">Code from the email</label>
              <input id="code" type="text" name="code" value={code} inputMode="numeric" maxLength={6}
                onChange={(e) => setCode(e.target.value)} autoComplete="one-time-code" required />
              {errors.code && <p className={styles.error}>{errors.code}</p>}
            </>
          )}

          {shows("password") && (
            <>
              <label htmlFor="password">{mode === "reset" ? "New password" : "Password"}</label>
              <input id="password" type="password" name="password" value={password}
                onChange={(e) => setPassword(e.target.value)}
                autoComplete={mode === "login" ? "current-password" : "new-password"} required />
              {errors.password && <p className={styles.error}>{errors.password}</p>}
            </>
          )}

          {shows("confirmPassword") && (
            <>
              <label htmlFor="confirmPassword">Confirm Password</label>
              <input id="confirmPassword" type="password" name="confirmPassword" value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)} autoComplete="new-password" required />
              {errors.confirmPassword && <p className={styles.error}>{errors.confirmPassword}</p>}
            </>
          )}

          {submitError && <p className={styles.error} role="alert">{submitError}</p>}

          {mode === "register" && (
            <p className={styles.legal}>
              By signing up you agree to the{" "}
              <button type="button" className={styles.legalLink} onClick={() => setLegal(termsText)}>Terms of use</button>
              {" "}and confirm you have read the{" "}
              <button type="button" className={styles.legalLink} onClick={() => setLegal(privacyText)}>Privacy notice</button>.
            </p>
          )}

          <button type="submit" disabled={submitting}>{SUBMIT[mode][submitting ? 1 : 0]}</button>
        </form>

        {(mode === "verify" || mode === "reset") && (
          <button type="button" className={styles.modeToggle} onClick={sendNewCode} disabled={submitting}>
            Didn't get it? Send a new code
          </button>
        )}
        {mode === "login" && (
          <button type="button" className={styles.modeToggle} onClick={() => go("forgot")}>Forgot password?</button>
        )}
        <button type="button" className={styles.modeToggle} onClick={() => go(mode === "login" ? "register" : "login")}>
          {mode === "login" ? "Don't have an account? Sign up" : mode === "register" ? "Already have an account? Log in" : "Back to sign in"}
        </button>
      </div>
      {legal && <LegalText text={legal} onClose={() => setLegal(null)} />}
    </div>
  );
}

function LegalText({ text, onClose }: { text: string; onClose: () => void }) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => ref.current?.showModal(), []);
  return (
    <dialog ref={ref} className={styles.legalDialog} onCancel={onClose} aria-label="Legal text">
      <pre className={styles.legalText}>{readableMarkdown(text)}</pre>
      <button type="button" className={styles.modeToggle} onClick={onClose} autoFocus>Close</button>
    </dialog>
  );
}
