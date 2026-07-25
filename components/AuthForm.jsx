"use client";

import { useActionState, useState } from "react";
import { motion, AnimatePresence, useReducedMotion } from "motion/react";
import { authenticate } from "@/app/login/actions";

/** Turns Supabase's terse auth errors into something actionable. */
function hintFor(message = "") {
  const m = message.toLowerCase();
  if (m.includes("invalid login credentials"))
    return "If you haven't made an account on this database yet, use \u201CCreate one\u201D below.";
  if (m.includes("email not confirmed"))
    return "Click the link Supabase emailed you, or turn off Authentication \u2192 Sign In / Providers \u2192 Email \u2192 Confirm email.";
  if (m.includes("already registered") || m.includes("already been registered"))
    return "That address already has an account \u2014 sign in instead.";
  if (m.includes("fetch") || m.includes("network"))
    return "The app couldn't reach Supabase. Check NEXT_PUBLIC_SUPABASE_URL in .env.local, and restart the dev server after editing it.";
  if (m.includes("api key") || m.includes("jwt") || m.includes("unauthorized"))
    return "That key doesn't match the project. Recopy both values from Supabase \u2192 Settings, then restart the dev server.";
  return null;
}

export default function AuthForm() {
  const reduce = useReducedMotion();
  const [mode, setMode] = useState("in");
  const [state, formAction, pending] = useActionState(authenticate, {});

  const up = mode === "up";
  const hint = state?.error ? hintFor(state.error) : null;

  return (
    <div className="centerWrap">
      <div className="card cardRise">
        <p className="eyebrow">Private archive</p>
        <h1>{up ? "Create your account" : "Sign in"}</h1>
        <p className="lede">
          {up
            ? "One account holds everything. Sign in from a phone or laptop to see the same vault."
            : "Your topics, items and files, on any device you sign in from."}
        </p>

        <form className="stack" action={formAction}>
          <input type="hidden" name="intent" value={mode} />

          <AnimatePresence>
            {state?.error && (
              <motion.div
                className="formError"
                initial={reduce ? false : { opacity: 0, height: 0 }}
                animate={{ opacity: 1, height: "auto" }}
                exit={{ opacity: 0, height: 0 }}
              >
                <strong>{state.error}</strong>
                {hint && <span>{hint}</span>}
              </motion.div>
            )}
            {state?.note && (
              <motion.p
                className="formNote"
                initial={reduce ? false : { opacity: 0, height: 0 }}
                animate={{ opacity: 1, height: "auto" }}
                exit={{ opacity: 0, height: 0 }}
              >
                {state.note}
              </motion.p>
            )}
          </AnimatePresence>

          <div>
            <label className="lbl" htmlFor="email">Email</label>
            <input
              id="email" name="email" className="field" type="email"
              autoComplete="email" placeholder="you@example.com" required
            />
          </div>

          <div>
            <label className="lbl" htmlFor="password">Password</label>
            <input
              id="password" name="password" className="field" type="password"
              autoComplete={up ? "new-password" : "current-password"}
              placeholder="At least 6 characters" required minLength={6}
            />
          </div>

          <button className="btn" type="submit" disabled={pending}>
            {pending ? "Working\u2026" : up ? "Create account" : "Sign in"}
          </button>
        </form>

        <p className="swap">
          {up ? "Already have an account?" : "No account yet?"}{" "}
          <button type="button" onClick={() => setMode(up ? "in" : "up")}>
            {up ? "Sign in" : "Create one"}
          </button>
        </p>
      </div>
    </div>
  );
}
