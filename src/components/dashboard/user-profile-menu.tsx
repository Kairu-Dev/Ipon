"use client";

import { useState, useRef, useEffect } from "react";
import { useUser, useClerk } from "@clerk/nextjs";
import Link from "next/link";
import Image from "next/image";

export function UserProfileMenu() {
  const { user, isLoaded } = useUser();
  const { signOut } = useClerk();
  const [isOpen, setIsOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handleOutsideClick = (e: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        setIsOpen(false);
      }
    };
    if (isOpen) {
      document.addEventListener("mousedown", handleOutsideClick);
    }
    return () => document.removeEventListener("mousedown", handleOutsideClick);
  }, [isOpen]);

  if (!isLoaded || !user) {
    return <div className="w-8 h-8 rounded-full bg-surface-container animate-pulse" />;
  }

  const name = user.fullName || user.firstName || "User";
  const email = user.primaryEmailAddress?.emailAddress || "";
  const initials = name
    .split(" ")
    .map((n) => n[0])
    .join("")
    .slice(0, 2)
    .toUpperCase();

  return (
    <div className="relative" ref={menuRef}>
      <button
        type="button"
        onClick={() => setIsOpen((prev) => !prev)}
        aria-label="User profile menu"
        aria-expanded={isOpen}
        className="w-8 h-8 rounded-full overflow-hidden border border-outline-variant/60 hover:ring-2 hover:ring-primary/40 focus:outline-none focus-visible:ring-2 focus-visible:ring-primary/50 transition-all flex items-center justify-center bg-primary/10 text-primary font-bold text-xs cursor-pointer"
      >
        {user.imageUrl ? (
          <Image
            src={user.imageUrl}
            alt={name}
            width={32}
            height={32}
            className="w-full h-full object-cover"
            unoptimized
          />
        ) : (
          <span>{initials}</span>
        )}
      </button>

      {isOpen && (
        <div className="absolute right-0 mt-2 w-64 bg-surface-container-lowest border border-outline-variant/60 rounded-2xl shadow-xl py-2 z-50 animate-in fade-in zoom-in-95 duration-100">
          <div className="px-4 py-3 border-b border-outline-variant/30">
            <p className="font-semibold text-sm text-on-surface truncate">{name}</p>
            <p className="text-xs text-on-surface-variant truncate">{email}</p>
          </div>

          <div className="py-1">
            <Link
              href="/dashboard/settings"
              onClick={() => setIsOpen(false)}
              className="flex items-center gap-2.5 px-4 py-2 text-sm text-on-surface hover:bg-surface-container-low transition-colors"
            >
              <span className="material-symbols-outlined text-lg" aria-hidden="true">settings</span>
              Account Settings
            </Link>
          </div>

          <div className="pt-1 border-t border-outline-variant/30">
            <button
              type="button"
              onClick={() => void signOut({ redirectUrl: "/login" })}
              className="w-full flex items-center gap-2.5 px-4 py-2 text-sm text-error hover:bg-error-container/30 transition-colors cursor-pointer text-left"
            >
              <span className="material-symbols-outlined text-lg" aria-hidden="true">logout</span>
              Log out
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
