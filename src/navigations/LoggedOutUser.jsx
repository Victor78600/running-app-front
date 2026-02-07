import { useAuth } from "../context/AuthContext";
import { Navigate, Outlet } from "react-router-dom";

function LoggedOutUser() {
  const { isLoggedIn, isLoading, } = useAuth();

//   if (isLoading) {
//     return <p>Loading... </p>;
//   }

 if (isLoading) {
    return null; // ou loader
  }
  if (isLoggedIn) {
    console.log("logged out 2")
    // return <Navigate to={`/${user._id}`} />;
    return <Navigate to="/" />;

  }

  return <Outlet />;
}

export default LoggedOutUser;