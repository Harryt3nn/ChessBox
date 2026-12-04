/*apps/desktop/src/components/logIn.tsx*/


import { useEffect, useRef, useState } from "react";
import privacyText from "../../../../documentation/PRIVACY.md?raw";
import termsText from "../../../../documentation/TERMS.md?raw";
import { usernameSchema, passwordSchema, emailSchema, loginInputSchema } from "@chessbox/shared";
import toast from "react-hot-toast";
import { trpc, adoptToken } from '../trpc'
import { TOKEN_NOT_SAVED } from "../account/forms";
import { readableMarkdown } from "../account/legal";
import styles from "./logIn.module.css";
import type { inferRouterOutputs } from '@trpc/server';
import type { AppRouter } from '@chessbox/shared/router';

type RouterOutput = inferRouterOutputs<AppRouter>;
type User = RouterOutput["auth"]["me"];

type Mode = "login" | "register";

export function LogIn({ onSuccess }: { onSuccess: (user: User) => void }) {
  const [mode, setMode] = useState<Mode>("login");
  const [legal, setLegal] = useState<string | null>(null);

  const [username, setUsername] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");

  const [errors, setErrors] = useState<{
    username?: string;
    email?: string;
    password?: string;
    confirmPassword?: string;
  }>({});
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  function validate() {
    // signing in only checks the shape, like the server: holding it to the sign-up rules would lock out
    // accounts made before those rules were tightened
    const login = loginInputSchema.shape;
    const usernameResult = (mode === "login" ? login.username : usernameSchema).safeParse(username);
    const passwordResult = (mode === "login" ? login.password : passwordSchema).safeParse(password);
    const newErrors: typeof errors = {};

    if (!usernameResult.success) {
      newErrors.username = usernameResult.error.issues[0].message;
    }
    if (!passwordResult.success) {
      newErrors.password = passwordResult.error.issues[0].message;
    }

    if (mode === "register") {
      const emailResult = emailSchema.safeParse(email);
      if (!emailResult.success) {
        newErrors.email = emailResult.error.issues[0].message;
      }
      if (password !== confirmPassword) {
        newErrors.confirmPassword = "Passwords do not match";
      }
    }

    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  }

  function toggleMode() {
    setMode(mode === "login" ? "register" : "login");
    setErrors({});
    setSubmitError(null);
  }

   async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!validate()) return;

    setSubmitError(null);
    setSubmitting(true);

    try {
      const result =
        mode === "login"
          ? await trpc.auth.login.mutate({ username, password })
          : await trpc.auth.register.mutate({ username, email, password });

      const { saved } = await adoptToken(result.token);
      if (!saved) toast.error(`Signed in, ${TOKEN_NOT_SAVED}`, { duration: 8000 });

      const user = await trpc.auth.me.query();
      onSuccess(user);
    } catch (err) {
      setSubmitError(err instanceof Error ? err.message : `${mode === "login" ? "Login" : "Sign up"} failed`);
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className={styles.modalBackdrop}>
      <div className={styles.modalWindow}>
        <h2>{mode === "login" ? "Sign into ChessBox" : "Create your ChessBox account"}</h2>

        <form onSubmit={handleSubmit}>
          <label htmlFor="username">Username</label>
          <input
            id="username"
            type="text"
            name="username"
            value={username}
            onChange={(e) => setUsername(e.target.value)}
            required
          />
          {errors.username && <p className={styles.error}>{errors.username}</p>}

          {mode === "register" && (
            <>
              <label htmlFor="email">Email</label>
              <input
                id="email"
                type="email"
                name="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                required
              />
              {errors.email && <p className={styles.error}>{errors.email}</p>}
            </>
          )}

          <label htmlFor="password">Password</label>
          <input
            id="password"
            type="password"
            name="password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            required
          />
          {errors.password && <p className={styles.error}>{errors.password}</p>}

          {mode === "register" && (
            <>
              <label htmlFor="confirmPassword">Confirm Password</label>
              <input
                id="confirmPassword"
                type="password"
                name="confirmPassword"
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                required
              />
              {errors.confirmPassword && <p className={styles.error}>{errors.confirmPassword}</p>}
            </>
          )}

          {submitError && <p className={styles.error}>{submitError}</p>}

          {mode === "register" && (
            <p className={styles.legal}>
              By signing up you agree to the{" "}
              <button type="button" className={styles.legalLink} onClick={() => setLegal(termsText)}>Terms of use</button>
              {" "}and confirm you have read the{" "}
              <button type="button" className={styles.legalLink} onClick={() => setLegal(privacyText)}>Privacy notice</button>.
            </p>
          )}

          <button type="submit" disabled={submitting}>
            {submitting
              ? mode === "login" ? "Signing in..." : "Creating account..."
              : mode === "login" ? "Log In" : "Sign Up"}
          </button>
        </form>

        <button type="button" className={styles.modeToggle} onClick={toggleMode}>
          {mode === "login"
            ? "Don't have an account? Sign up"
            : "Already have an account? Log in"}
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
