import type { ReactElement } from "react";
import { Navigate, useLocation } from "react-router-dom";
import { getAuthToken } from "../api/authToken";

export function RequireAuth({ children }: { children: ReactElement }) {
  const location = useLocation();
  const token = getAuthToken();

  if (!token) {
    return <Navigate to="/login" replace state={{ from: location }} />;
  }

  return children;
}
