import { useSyncExternalStore, type ReactElement } from "react";
import { Navigate } from "react-router-dom";
import { getAuthToken, subscribeToAuthToken } from "../api/authToken";

export function RequireAuth({ children }: { children: ReactElement }) {
  const token = useSyncExternalStore(subscribeToAuthToken, getAuthToken);

  if (!token) {
    return <Navigate to="/login" replace />;
  }

  return children;
}
