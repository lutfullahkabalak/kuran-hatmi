import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { createBrowserRouter, Navigate, Outlet, RouterProvider, useLocation } from "react-router";
import { MotionConfig } from "motion/react";
import { Toaster } from "sonner";
import "./styles.css";
import { AuthProvider, useAuth } from "./lib/auth";
import { Layout } from "./components/Layout";
import { AuthPage } from "./pages/AuthPage";
import { HomePage } from "./pages/HomePage";
import { HatimPage } from "./pages/HatimPage";
import { FullPageLoader } from "./components/Loader";
import { Ambient } from "./components/Brand";
import { BurstLayer } from "./components/Celebrate";

function RequireAuth() {
  const { user, ready } = useAuth();
  const location = useLocation();
  if (!ready) return <FullPageLoader />;
  if (!user) return <Navigate to="/giris" replace state={{ from: location.pathname }} />;
  return <Outlet />;
}

const router = createBrowserRouter([
  { path: "/giris", element: <AuthPage /> },
  {
    element: <RequireAuth />,
    children: [
      {
        element: <Layout />,
        children: [
          { path: "/", element: <HomePage /> },
          { path: "/hatim/:id/:round?", element: <HatimPage /> },
        ],
      },
    ],
  },
  { path: "*", element: <Navigate to="/" replace /> },
]);

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <MotionConfig reducedMotion="user">
      <AuthProvider>
        <Ambient />
        <RouterProvider router={router} />
        <BurstLayer />
        <Toaster
          position="top-center"
          toastOptions={{
            style: {
              background: "#ffffff",
              color: "#16131d",
              border: "none",
              borderRadius: "18px",
              boxShadow: "inset 0 0 0 1px rgb(22 19 29 / 0.08), 0 20px 50px -20px rgb(22 19 29 / 0.35)",
              fontFamily: "Geist, sans-serif",
              fontWeight: 500,
            },
          }}
        />
      </AuthProvider>
    </MotionConfig>
  </StrictMode>,
);
