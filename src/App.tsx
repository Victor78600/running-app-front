// Liste des pages de l'application et de leurs URL.
import { Route, Routes } from "react-router-dom";
import Layout from "./layouts/Layout";
import HomePage from "./pages/Hompage";
import ProfilPage from "./pages/ProfilPage";
import EditPreferences from "./pages/EditPreferences";
import LoginPage from "./pages/Loginpage";
import SignupPage from "./pages/SignupPage";
import LoggedOutUser from "./navigations/LoggedOutUser";
import LoggedInUser from "./navigations/LoggedInUser";
import UserLayout from "./layouts/UserLayout";

function App() {
  return (
    <>
      <div className="App">
        <Routes>
          {/* Toutes les pages partagent le même gabarit (barre de navigation) */}
          <Route element={<Layout />}>
            <Route index element={<HomePage />} />
            {/* Pages réservées aux utilisateurs connectés */}
            <Route element={<LoggedInUser />}>
              <Route path="/:id" element={<ProfilPage />} />
              <Route path="/:id/edit" element={<EditPreferences />} />
              <Route path="/user" element={<UserLayout />} />
            </Route>
            {/* Pages réservées aux visiteurs non connectés */}
            <Route element={<LoggedOutUser />}>
              <Route path="/signup" element={<SignupPage />} />
              <Route path="/login" element={<LoginPage />} />
            </Route>
          </Route>
        </Routes>
      </div>
    </>
  );
}

export default App;
