import { useAuth } from "../context/AuthContext";
import { Navigate, Outlet } from "react-router-dom";

function LoggedOutUser() {
  const { isLoggedIn, isLoading, user } = useAuth();

  if (isLoading) {
    return null;
  }

  if (isLoggedIn && user?._id) {
    return <Navigate to={`/${user._id}`} />;
  }

  return <Outlet />;
}

export default LoggedOutUser;
