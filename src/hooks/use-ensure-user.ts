"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useConvexAuth, useMutation } from "convex/react";
import { api } from "../../convex/_generated/api";
import { Id } from "../../convex/_generated/dataModel";

export function useEnsureUser() {
  const { isAuthenticated, isLoading: isAuthLoading } = useConvexAuth();
  const ensureUserMutation = useMutation(api.users.ensureUser);
  const ensureCategoriesMutation = useMutation(api.categories.ensureDefaults);
  const ensurePaymentMethodsMutation = useMutation(api.paymentMethods.ensureDefaults);
  const [userId, setUserId] = useState<Id<"users"> | null>(null);
  const [error, setError] = useState<Error | null>(null);
  const [retryCount, setRetryCount] = useState(0);
  const syncedRef = useRef(false);

  const retry = useCallback(() => {
    syncedRef.current = false;
    setError(null);
    setUserId(null);
    setRetryCount((c) => c + 1);
  }, []);

  useEffect(() => {
    if (!isAuthLoading && !isAuthenticated) {
      syncedRef.current = false;
      return;
    }

    if (!isAuthenticated || isAuthLoading || syncedRef.current) {
      return;
    }

    let isMounted = true;
    let completed = false;
    syncedRef.current = true;

    ensureUserMutation()
      .then(async (id) => {
        await Promise.allSettled([
          ensureCategoriesMutation?.(),
          ensurePaymentMethodsMutation?.(),
        ]);
        completed = true;
        if (isMounted) {
          setError(null);
          setUserId(id);
        }
      })
      .catch((err) => {
        syncedRef.current = false;
        if (isMounted) {
          setError(err instanceof Error ? err : new Error(String(err)));
        }
      });

    return () => {
      isMounted = false;
      if (!completed) {
        syncedRef.current = false;
      }
    };
  }, [
    isAuthenticated,
    isAuthLoading,
    retryCount,
    ensureUserMutation,
    ensureCategoriesMutation,
    ensurePaymentMethodsMutation,
  ]);

  const effectiveUserId = isAuthenticated ? userId : null;
  const effectiveError = isAuthenticated ? error : null;
  const isReady = isAuthenticated && !isAuthLoading && effectiveUserId !== null;
  const isEnsuring =
    isAuthenticated && !isAuthLoading && effectiveUserId === null && effectiveError === null;

  return {
    isReady,
    userId: effectiveUserId,
    isLoading: isAuthLoading || isEnsuring,
    error: effectiveError,
    retry,
  };
}
