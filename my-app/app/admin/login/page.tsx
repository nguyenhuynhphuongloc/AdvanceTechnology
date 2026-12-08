"use client";

import { useState } from "react";
import { ShieldIcon } from "@/components/marketplace/MarketplaceUI";
import { useRouter, useSearchParams } from "next/navigation";
import { AdminApiError, loginAdmin } from "@/lib/admin/api";
import { setAdminSessionToken } from "@/lib/admin/session";
import { commerceMode } from "@/lib/commerce/config";
import { login, CommerceError } from "@/lib/commerce/client";
import { safeReturnPath } from "@/lib/commerce/redirect";

export default function AdminLoginPage() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);

  const handleSubmit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setError("");

    if (!email.trim() || !password.trim()) {
      setError("Enter both email and password.");
      return;
    }

    setIsSubmitting(true);

    try {
      if (commerceMode) await login('user', email.trim(), password);
      else {
        const response = await loginAdmin(email.trim(), password);
        setAdminSessionToken(response.accessToken);
      }

      const redirectTarget = searchParams.get("redirect");
      router.replace(safeReturnPath(redirectTarget, '/admin', '/admin'));
      router.refresh();
    } catch (error) {
      if (error instanceof AdminApiError || error instanceof CommerceError) {
        setError(error.message);
      } else {
        setError("Could not sign in right now. Please try again.");
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <main className="min-h-screen flex items-center justify-center bg-gradient-to-br from-blue-50 to-indigo-100 p-4 text-gray-950">
      <div className="w-full max-w-md rounded-xl border border-black/10 bg-white p-6 shadow-sm">
        <div className="mb-6 text-center">
          <div className="mx-auto mb-4 flex h-16 w-16 items-center justify-center rounded-full bg-[#030213]/10">
            <ShieldIcon className="h-8 w-8 text-[#030213]" />
          </div>
          <h1 className="text-2xl font-semibold text-gray-950">Admin Login</h1>
          <p className="mt-1 text-sm text-gray-500">
            Sign in to access the admin dashboard
          </p>
        </div>

        <form className="space-y-4" onSubmit={handleSubmit}>
          <div>
            <label
              htmlFor="admin-email"
              className="mb-2 block text-sm font-medium text-gray-950"
            >
              Email
            </label>
            <input
              id="admin-email"
              autoComplete="email"
              type="email"
              required
              value={email}
              onChange={(event) => setEmail(event.target.value)}
              placeholder="you@example.com"
              className="h-9 w-full rounded-md border border-gray-200 bg-[#f3f3f5] px-3 py-1 text-sm text-gray-950"
            />
          </div>

          <div>
            <label
              htmlFor="admin-password"
              className="mb-2 block text-sm font-medium text-gray-950"
            >
              Password
            </label>
            <input
              id="admin-password"
              autoComplete="current-password"
              type="password"
              required
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              placeholder="Enter your password"
              className="h-9 w-full rounded-md border border-gray-200 bg-[#f3f3f5] px-3 py-1 text-sm text-gray-950"
            />
          </div>

          {error && (
            <p role="alert" className="text-sm text-red-600">
              {error}
            </p>
          )}

          <button
            type="submit"
            disabled={isSubmitting}
            className="h-9 w-full rounded-md bg-[#030213] py-2 text-sm font-semibold text-white transition hover:bg-black/80 disabled:cursor-not-allowed disabled:bg-black/50"
          >
            {isSubmitting ? "Signing in..." : "Sign in"}
          </button>
        </form>

        <p className="mt-6 text-center text-sm text-black/60">
          No account? Please contact IT support.
        </p>
      </div>
    </main>
  );
}
