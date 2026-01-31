// import { useState } from 'react'
import { Route, Routes } from "react-router-dom";
import Layout from "./layouts/Layout";
import HomePage from "./pages/Hompage";
import ProfilPage from "./pages/ProfilPage";
import LoginPage from "./pages/Loginpage";
import SignupPage from "./pages/SignupPage";
import LoggedOutUser from "./navigations/LoggedOutUser";
import LoggedInUser from "./navigations/LoggedInUser";
import UserLayout from "./layouts/UserLayout";
// import './App.css'

function App() {
  // const [count, setCount] = useState(0)

  return (
    <>
      <div className="App">
        <Routes>
          <Route element={<Layout />}>
            <Route index element={<HomePage />} />

            <Route element={<LoggedInUser />}>
              <Route path="/user" element={<UserLayout />} />
              <Route path="/:id" element={<ProfilPage />} />
            </Route>
            
            <Route element={<LoggedOutUser />}>
              <Route path="/signup" element={<SignupPage />} />
              <Route path="/login" element={<LoginPage />} />
            </Route>

          </Route>
        </Routes>
      </div>
    </>
  )
}

export default App
