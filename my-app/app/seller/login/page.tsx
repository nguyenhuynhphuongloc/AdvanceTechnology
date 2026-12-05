"use client";

import { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import {
  Button,
  Card,
  CardContent,
  CardHeader,
  Input,
  Label,
  StoreIcon,
} from "@/components/marketplace/MarketplaceUI";
import { useSellerAuth } from "@/lib/seller/auth-context";

export default function SellerLoginPage() {
  const { login, isLoggedIn, isLoading } = useSellerAuth();
  const router = useRouter();

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);

  useEffect(() => {
    if (!isLoading && isLoggedIn) {
      router.push("/seller/dashboard");
    }
  }, [isLoading, isLoggedIn, router]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setIsSubmitting(true);

    try {
      await login(email, password);
      router.push("/seller/dashboard");
    } catch (err) {
      const msg =
        err instanceof Error ? err.message : "Login failed. Please try again.";
      if (
        msg.toLowerCase().includes("credentials") ||
        msg.toLowerCase().includes("password") ||
        msg.toLowerCase().includes("invalid")
      ) {
        setError("Incorrect email or password. Please try again.");
      } else if (msg.toLowerCase().includes("not a seller")) {
        setError("This account is not a seller account.");
      } else {
        setError(msg);
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  if (isLoading) {
    return (
      <div className="flex h-screen w-full items-center justify-center bg-white">
        <div className="h-10 w-10 border-2 border-blue-500 border-t-transparent rounded-full animate-spin" />
      </div>
    );
  }

  return (
    <main className="min-h-screen bg-gradient-to-br from-blue-50 to-indigo-100 flex items-center justify-center p-4">
      <Card className="w-full max-w-md">
        <CardHeader className="text-center">
          <div className="w-16 h-16 bg-blue-600 rounded-full flex items-center justify-center mx-auto mb-4">
            <StoreIcon className="w-8 h-8 text-white" />
          </div>
          <h1 className="text-2xl font-semibold">Seller Login</h1>
          <p className="text-sm text-gray-500">Sign in to manage your shop</p>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="seller-email">Email</Label>
              <Input
                id="seller-email"
                type="email"
                autoComplete="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="seller@example.com"
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="seller-password">Password</Label>
              <Input
                id="seller-password"
                type="password"
                autoComplete="current-password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Enter your password"
              />
            </div>
            {error && (
              <p
                role="alert"
                className="rounded-md border border-red-200 bg-red-50 p-3 text-sm text-red-700"
              >
                {error}
              </p>
            )}
            <Button
              type="submit"
              className="w-full"
              size="lg"
              disabled={isSubmitting}
            >
              {isSubmitting ? "Signing in..." : "Sign In"}
            </Button>
            <p className="text-center text-sm text-gray-600">
              Don&apos;t have a shop?{" "}
              <Link
                href="/seller/register"
                className="text-blue-600 hover:underline font-medium"
              >
                Register now
              </Link>
            </p>
          </form>
          <Link
            href="/marketplace"
            className="mt-4 block text-center text-sm text-gray-500 hover:underline"
          >
            Back to marketplace
          </Link>
        </CardContent>
      </Card>
    </main>
  );
}
