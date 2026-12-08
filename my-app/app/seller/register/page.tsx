"use client";

import { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { useSellerAuth } from "@/lib/seller/auth-context";
import { createMyShop } from "@/lib/seller/shop-api";
import { commerceMode } from "@/lib/commerce/config";
import { onboardSeller } from "@/lib/commerce/client";

export default function SellerRegisterPage() {
  const { register, isLoggedIn, isLoading } = useSellerAuth();
  const router = useRouter();

  const [step, setStep] = useState(1);
  const [error, setError] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [shopCreationFailed, setShopCreationFailed] = useState(false);
  const [shopCreationError, setShopCreationError] = useState("");

  // Step 1 fields
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [fullName, setFullName] = useState("");
  const [phone, setPhone] = useState("");

  // Step 2 fields
  const [businessName, setBusinessName] = useState("");
  const [shopName, setShopName] = useState("");
  const [shopSlug, setShopSlug] = useState("");
  const [description, setDescription] = useState("");
  const [address, setAddress] = useState("");

  useEffect(() => {
    if (!isLoading && isLoggedIn) {
      router.push("/seller/dashboard");
    }
  }, [isLoading, isLoggedIn, router]);

  // Auto-generate slug from shopName
  useEffect(() => {
    if (shopName) {
      const slug = shopName
        .toLowerCase()
        .replace(/[^a-z0-9\s-]/g, "")
        .replace(/\s+/g, "-")
        .replace(/-+/g, "-")
        .slice(0, 50);
      setShopSlug(slug);
    }
  }, [shopName]);

  const validateStep1 = (): string | null => {
    if (!email.trim()) return "Email is required.";
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email))
      return "Please enter a valid email address.";
    if (!password) return "Password is required.";
    if (password.length < 6) return "Password must be at least 6 characters.";
    if (password !== confirmPassword) return "Passwords do not match.";
    if (!fullName.trim()) return "Full name is required.";
    return null;
  };

  const validateStep2 = (): string | null => {
    if (!businessName.trim()) return "Business name is required.";
    if (!shopName.trim()) return "Shop name is required.";
    if (!shopSlug.trim()) return "Shop URL slug is required.";
    if (!/^[a-z0-9-]+$/.test(shopSlug))
      return "Shop URL can only contain lowercase letters, numbers, and hyphens.";
    if (shopSlug.length < 3) return "Shop URL must be at least 3 characters.";
    if (!address.trim()) return "Business address is required.";
    return null;
  };

  const handleNext = () => {
    setError("");
    const err = validateStep1();
    if (err) {
      setError(err);
      return;
    }
    setStep(2);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setIsSubmitting(true);

    const validationError = validateStep2();
    if (validationError) {
      setError(validationError);
      setIsSubmitting(false);
      return;
    }

    try {
      if (commerceMode) {
        await onboardSeller({ email: email.trim(), password, name: fullName.trim(), shopName: shopName.trim(), shopSlug: shopSlug.trim(), description, phone, address, businessName });
        window.location.assign('/seller/profile');
        return;
      }
      // 1. Register seller account
      await register(email, password, fullName);

      // 2. Try to create shop (may fail if store-service is down)
      try {
        await createMyShop({
          name: shopName,
          slug: shopSlug,
          description: description || undefined,
          contactEmail: email,
          contactPhone: phone || undefined,
          address: address,
        });
        router.push("/seller/dashboard");
      } catch (shopErr) {
        // Store-service likely down — still account was created
        setShopCreationFailed(true);
        setShopCreationError(
          shopErr instanceof Error ? shopErr.message : "Shop creation failed",
        );
        // Still redirect but user needs to complete shop setup
        router.push("/seller/shop");
      }
    } catch (err) {
      const msg =
        err instanceof Error
          ? err.message
          : "Registration failed. Please try again.";
      if (
        msg.toLowerCase().includes("already") ||
        msg.toLowerCase().includes("exists")
      ) {
        setError(
          "An account with this email already exists. Please sign in instead.",
        );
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
    <main className="min-h-screen bg-gradient-to-br from-blue-50 to-indigo-100 flex items-start justify-center p-4 py-8">
      <div className="w-full max-w-2xl rounded-xl border border-gray-200 bg-white p-6 text-gray-950">
        <div>
          <div className="mb-6 text-center">
            <div className="mx-auto mb-4 flex h-16 w-16 items-center justify-center rounded-full bg-blue-600 text-white">
              <svg
                aria-hidden="true"
                className="h-8 w-8"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth={2}
              >
                <path d="M4 10h16l-1-5H5l-1 5Zm1 0v9h14v-9M9 19v-5h6v5" />
              </svg>
            </div>
            <h1 className="text-2xl font-semibold">Become a Seller</h1>
            <p className="mt-1 text-sm text-gray-500">
              Create your shop and start selling
            </p>
          </div>
          {/* Progress Steps */}
          <div className="flex items-center gap-2 mb-8">
            {[1, 2].map((s) => (
              <div key={s} className="flex items-center gap-2">
                <div
                  className={`h-8 w-8 rounded-lg flex items-center justify-center text-sm font-bold transition-all ${
                    step >= s
                      ? "bg-blue-500 text-white"
                      : "bg-gray-200 text-gray-400"
                  }`}
                >
                  {s}
                </div>
                <span
                  className={`text-sm font-semibold ${step >= s ? "text-gray-900" : "text-gray-400"}`}
                >
                  {s === 1 ? "Account" : "Shop Setup"}
                </span>
                {s < 2 && (
                  <div
                    className={`h-px w-8 mx-1 ${step > s ? "bg-blue-400" : "bg-gray-200"}`}
                  />
                )}
              </div>
            ))}
          </div>

          {/* Step 1 */}
          {step === 1 && (
            <form
              id="step1-form"
              onSubmit={(e) => {
                e.preventDefault();
                handleNext();
              }}
              className="space-y-5"
            >
              <div>
                <h2 className="text-2xl font-bold text-gray-900 tracking-tight mb-1">
                  Create your account
                </h2>
                <p className="text-gray-500 text-sm">
                  Enter your account details to get started
                </p>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div className="col-span-2">
                  <label htmlFor="seller-register-fullName" className="mb-1.5 block text-sm font-semibold text-gray-700">
                    Full Name *
                  </label>
                  <input
                    type="text"
                    required
                    id="seller-register-fullName" value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    placeholder="Nguyen Van A"
                    className="w-full rounded-xl border border-gray-200 bg-white px-3 py-2 text-sm text-gray-900 outline-none focus:border-blue-400 focus:ring-2 focus:ring-blue-100 transition-all placeholder:text-gray-400"
                  />
                </div>
                <div className="col-span-2">
                  <label htmlFor="seller-register-email" className="mb-1.5 block text-sm font-semibold text-gray-700">
                    Email *
                  </label>
                  <input
                    type="email"
                    required
                    id="seller-register-email" value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="seller@example.com"
                    className="w-full rounded-xl border border-gray-200 bg-white px-3 py-2 text-sm text-gray-900 outline-none focus:border-blue-400 focus:ring-2 focus:ring-blue-100 transition-all placeholder:text-gray-400"
                  />
                </div>
                <div className="col-span-2">
                  <label htmlFor="seller-register-phone" className="mb-1.5 block text-sm font-semibold text-gray-700">
                    Phone
                  </label>
                  <input
                    type="tel"
                    id="seller-register-phone" value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    placeholder="0901234567"
                    className="w-full rounded-xl border border-gray-200 bg-white px-3 py-2 text-sm text-gray-900 outline-none focus:border-blue-400 focus:ring-2 focus:ring-blue-100 transition-all placeholder:text-gray-400"
                  />
                </div>
                <div>
                  <label htmlFor="seller-register-password" className="mb-1.5 block text-sm font-semibold text-gray-700">
                    Password *
                  </label>
                  <input
                    type="password"
                    required
                    id="seller-register-password" value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Min 6 characters"
                    className="w-full rounded-xl border border-gray-200 bg-white px-3 py-2 text-sm text-gray-900 outline-none focus:border-blue-400 focus:ring-2 focus:ring-blue-100 transition-all placeholder:text-gray-400"
                  />
                </div>
                <div>
                  <label htmlFor="seller-register-confirmPassword" className="mb-1.5 block text-sm font-semibold text-gray-700">
                    Confirm Password *
                  </label>
                  <input
                    type="password"
                    required
                    id="seller-register-confirmPassword" value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    placeholder="Repeat password"
                    className="w-full rounded-xl border border-gray-200 bg-white px-3 py-2 text-sm text-gray-900 outline-none focus:border-blue-400 focus:ring-2 focus:ring-blue-100 transition-all placeholder:text-gray-400"
                  />
                </div>
              </div>

              {error && (
                <div className="rounded-xl bg-red-50 border border-red-200 px-4 py-3 text-sm font-semibold text-red-700">
                  {error}
                </div>
              )}

              <button
                type="submit"
                form="step1-form"
                className="w-full cursor-pointer rounded-xl bg-[#030213] py-2 text-sm font-bold text-white transition-all hover:bg-[#030213]/90 active:scale-[0.99] "
              >
                Continue to Shop Setup &rarr;
              </button>
            </form>
          )}

          {/* Step 2 */}
          {step === 2 && (
            <form onSubmit={handleSubmit} className="space-y-5">
              <div>
                <h2 className="text-2xl font-bold text-gray-900 tracking-tight mb-1">
                  Set up your shop
                </h2>
                <p className="text-gray-500 text-sm">
                  Tell customers about your business
                </p>
              </div>

              <div className="space-y-4">
                <div>
                  <label htmlFor="seller-register-businessName" className="mb-1.5 block text-sm font-semibold text-gray-700">
                    Business Name *
                  </label>
                  <input
                    type="text"
                    required
                    id="seller-register-businessName" value={businessName}
                    onChange={(e) => setBusinessName(e.target.value)}
                    placeholder="My Company Ltd."
                    className="w-full rounded-xl border border-gray-200 bg-white px-3 py-2 text-sm text-gray-900 outline-none focus:border-blue-400 focus:ring-2 focus:ring-blue-100 transition-all placeholder:text-gray-400"
                  />
                </div>
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label htmlFor="seller-register-shopName" className="mb-1.5 block text-sm font-semibold text-gray-700">
                      Shop Name *
                    </label>
                    <input
                      type="text"
                      required
                      id="seller-register-shopName" value={shopName}
                      onChange={(e) => setShopName(e.target.value)}
                      placeholder="My Awesome Shop"
                      className="w-full rounded-xl border border-gray-200 bg-white px-3 py-2 text-sm text-gray-900 outline-none focus:border-blue-400 focus:ring-2 focus:ring-blue-100 transition-all placeholder:text-gray-400"
                    />
                  </div>
                  <div>
                    <label htmlFor="seller-register-shopSlug" className="mb-1.5 block text-sm font-semibold text-gray-700">
                      Shop URL *
                    </label>
                    <div className="relative">
                      <span className="absolute left-4 top-1/2 -translate-y-1/2 text-gray-400 text-sm">
                        /shop/
                      </span>
                      <input
                        type="text"
                        required
                        id="seller-register-shopSlug" value={shopSlug}
                        onChange={(e) =>
                          setShopSlug(
                            e.target.value
                              .toLowerCase()
                              .replace(/[^a-z0-9-]/g, ""),
                          )
                        }
                        className="w-full rounded-xl border border-gray-200 bg-white pl-14 pr-4 py-3.5 text-base text-gray-900 outline-none focus:border-blue-400 focus:ring-2 focus:ring-blue-100 transition-all placeholder:text-gray-400"
                      />
                    </div>
                  </div>
                </div>
                <div>
                  <label htmlFor="seller-register-description" className="mb-1.5 block text-sm font-semibold text-gray-700">
                    Shop Description
                  </label>
                  <textarea
                    rows={3}
                    id="seller-register-description" value={description}
                    onChange={(e) => setDescription(e.target.value)}
                    placeholder="Tell customers what makes your shop special..."
                    className="w-full rounded-xl border border-gray-200 bg-white px-3 py-2 text-sm text-gray-900 outline-none focus:border-blue-400 focus:ring-2 focus:ring-blue-100 transition-all resize-none placeholder:text-gray-400"
                  />
                </div>
                <div>
                  <label htmlFor="seller-register-address" className="mb-1.5 block text-sm font-semibold text-gray-700">
                    Business Address *
                  </label>
                  <input
                    type="text"
                    required
                    id="seller-register-address" value={address}
                    onChange={(e) => setAddress(e.target.value)}
                    placeholder="123 Main St, District 1, Ho Chi Minh City"
                    className="w-full rounded-xl border border-gray-200 bg-white px-3 py-2 text-sm text-gray-900 outline-none focus:border-blue-400 focus:ring-2 focus:ring-blue-100 transition-all placeholder:text-gray-400"
                  />
                </div>
              </div>

              {error && (
                <div className="rounded-xl bg-red-50 border border-red-200 px-4 py-3 text-sm font-semibold text-red-700">
                  {error}
                </div>
              )}

              {shopCreationFailed && (
                <div className="rounded-xl bg-amber-50 border border-amber-200 px-4 py-3 text-sm">
                  <p className="font-bold text-amber-800">
                    Account created! Shop setup pending.
                  </p>
                  <p className="text-amber-700 mt-1">
                    {shopCreationError ||
                      "Shop creation is temporarily unavailable. You can complete it from your dashboard."}
                  </p>
                </div>
              )}

              <div className="flex gap-3">
                <button
                  type="button"
                  onClick={() => {
                    setError("");
                    setStep(1);
                  }}
                  className="flex-1 cursor-pointer rounded-xl bg-gray-100 border border-gray-200 py-2 text-sm font-semibold text-gray-700 transition-all hover:bg-gray-200 active:scale-[0.99]"
                >
                  &larr; Back
                </button>
                <button
                  type="submit"
                  disabled={isSubmitting}
                  className="flex-[2] cursor-pointer rounded-xl bg-[#030213] py-2 text-sm font-bold text-white transition-all hover:bg-[#030213]/90 active:scale-[0.99] disabled:opacity-60 disabled:cursor-not-allowed "
                >
                  {isSubmitting ? (
                    <span className="flex items-center justify-center gap-2">
                      <span className="h-5 w-5 border-2 border-white border-t-transparent rounded-full animate-spin" />
                      Creating...
                    </span>
                  ) : (
                    "Create Seller Account"
                  )}
                </button>
              </div>
            </form>
          )}

          <div className="mt-6 text-center">
            <p className="text-gray-500 text-sm">
              Already have a seller account?{" "}
              <Link
                href="/seller/login"
                className="font-bold text-blue-600 hover:text-blue-700 hover:underline transition-colors"
              >
                Sign in
              </Link>
            </p>
          </div>

          <div className="mt-3 text-center">
            <Link
              href="/"
              className="text-sm text-gray-400 hover:text-gray-600 transition-colors"
            >
              &larr; Back to storefront
            </Link>
          </div>
        </div>
      </div>
    </main>
  );
}
