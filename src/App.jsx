import React, { Suspense, lazy } from "react";
import { Provider } from 'react-redux';
import {
  createBrowserRouter,
  RouterProvider,
  Navigate,
} from "react-router-dom";
import axios from "axios";
import { store } from './store/store';
import { logout } from './store/authSlice';
import LoaderDemo from "./components/ui/ProfessionalMedicalLoader ";

// Global 401 handler: if a session is invalidated (pre-2FA token or new login elsewhere),
// immediately clear local auth state and redirect to /signin.
axios.interceptors.response.use(
  (response) => response,
  (error) => {
    if (error?.response?.status === 401) {
      const requestUrl = error?.config?.url || "";
      const isAuthEndpoint =
        requestUrl.includes("/api/auth/login") ||
        requestUrl.includes("/api/auth/verify-otp") ||
        requestUrl.includes("/api/auth/resend-otp");
      if (!isAuthEndpoint && localStorage.getItem("accessToken")) {
        store.dispatch(logout());
        if (window.location.pathname !== "/signin") {
          window.location.replace("/signin");
        }
      }
    }
    return Promise.reject(error);
  }
);

const TechProviderClients = lazy(() => import("./pages/TechProviderClients"));
const AuditLogs = lazy(() => import("./pages/AuditLogs"));
const LandingPage = lazy(() => import("./pages/LandingPage"));
const SignUp = lazy(() => import("./pages/SignUp"));
const SignIn = lazy(() => import("./pages/SignIn"));

const CreateOrganization = lazy(() => import("./pages/CreateOrganization"));
const AppLayout = lazy(() => import("./components/layout/AppLayout"));
const Dashboard = lazy(() => import("./pages/Dashboard"));
const LeadsProspects = lazy(() => import("./pages/LeadsProspects"));
const Team = lazy(() => import("./pages/Team"));
const Whatsapp = lazy(() => import("./pages/Whatsapp"));
const AddMember = lazy(() => import("./subpages/AddMember"));
const ErrorPage = lazy(() => import("./pages/ErrorPage"));
const Templates = lazy(() => import("./pages/Templates"));
const TemplateAnalytics = lazy(() => import("./pages/TemplateAnalytics"));
const KnowledgeBase = lazy(() => import("./pages/KnowledgeBase"));
const Campaign = lazy(() => import("./pages/Campaign"));
const HomeResolver = lazy(() => import("./components/guards/HomeResolver"));
const ConnectedBusinessDetails = lazy(() => import("./pages/ConnectedBusinessDetails"))
const MetaRegistration = lazy(() => import("./pages/MetaRegistration"));
const router = createBrowserRouter(
  [
    // Public routes
    {
      path: "/signup",
      errorElement: (
        <Suspense fallback={<LoaderDemo />}>
          <ErrorPage />
        </Suspense>
      ),
      element: (
        <Suspense fallback={<LoaderDemo />}>
          <SignUp />
        </Suspense>
      ),
    },
    {
      path: "/signin",
      errorElement: (
        <Suspense fallback={<LoaderDemo />}>
          <ErrorPage />
        </Suspense>
      ),
      element: (
        <Suspense fallback={<LoaderDemo />}>
          <SignIn />
        </Suspense>
      ),
    },

    {
      path: "/setup",
      errorElement: (
        <Suspense fallback={<LoaderDemo />}>
          <ErrorPage />
        </Suspense>
      ),
      element: (
        <Suspense fallback={<LoaderDemo />}>
          <CreateOrganization />
        </Suspense>
      ),
    },
    {
      path: "/connected-business",
      errorElement: (
        <Suspense fallback={<LoaderDemo />}>
          <ErrorPage />
        </Suspense>
      ),
      element: (
        <Suspense fallback={<LoaderDemo />}>
          <ConnectedBusinessDetails />
        </Suspense>
      ),
    },


    // Protected app routes
    {
      path: "/",
      element: (
        <Suspense fallback={<LoaderDemo />}>
          <HomeResolver />
        </Suspense>
      ),
      children: [
        {
          index: true,
          element: (
            <Suspense fallback={<LoaderDemo />}>
              <Dashboard />
            </Suspense>
          ),
        },
        {
          path: "customers",
          element: (
            <Suspense fallback={<LoaderDemo />}>
              <LeadsProspects />
            </Suspense>
          ),
        },
        // Old routes redirect to customers
        { path: "leads-prospects", element: <Navigate to="/customers" replace /> },
        { path: "leads", element: <Navigate to="/customers" replace /> },
        { path: "prospects", element: <Navigate to="/customers" replace /> },

        {
          path: "inbox",
          element: (
            <Suspense fallback={<LoaderDemo />}>
              <Whatsapp />
            </Suspense>
          ),
        },
        // Old route redirect to inbox
        { path: "whatsapp", element: <Navigate to="/inbox" replace /> },
        {
          path: "templates",
          element: (
            <Suspense fallback={<LoaderDemo />}>
              <Templates />
            </Suspense>
          ),
        },
        {
          path: "templates/analytics",
          element: (
            <Suspense fallback={<LoaderDemo />}>
              <TemplateAnalytics />
            </Suspense>
          ),
        },
        {
          path: "campaign",
          element: (
            <Suspense fallback={<LoaderDemo />}>
              <Campaign />
            </Suspense>
          ),
        },
        {
          path: "knowledge-base",
          element: (
            <Suspense fallback={<LoaderDemo />}>
              <KnowledgeBase />
            </Suspense>
          ),
        },
        {
          path: "meta-registration",
          element: (
            <Suspense fallback={<LoaderDemo />}>
              <MetaRegistration />
            </Suspense>
          ),
        },
        {
          path: "profile",
          element: (
            <Suspense fallback={<LoaderDemo />}>
              <Team />
            </Suspense>
          ),
        },
        // Old route redirect to profile
        { path: "team", element: <Navigate to="/profile" replace /> },
        {
          path: "addMember",
          element: (
            <Suspense fallback={<LoaderDemo />}>
              <AddMember />
            </Suspense>
          ),
        },
        {
          path: "clients",
          element: (
            <Suspense fallback={<LoaderDemo />}>
              <TechProviderClients />
            </Suspense>
          ),
        },
        {
          path: "audit-logs",
          element: (
            <Suspense fallback={<LoaderDemo />}>
              <AuditLogs />
            </Suspense>
          ),
        },
      ],
      errorElement: (
        <Suspense fallback={<LoaderDemo />}>
          <ErrorPage />
        </Suspense>
      ),
    },

    // Error page
    {
      path: "/error/:status",
      element: (
        <Suspense fallback={<LoaderDemo />}>
          <ErrorPage />
        </Suspense>
      ),
    },

    // Catch all
    { path: "*", element: <Navigate to="/error/404" replace /> },
  ],
  {
    future: {
      v7_startTransition: true,
      v7_relativeSplatPath: true,
    },
  }
);




const injectGlobalBorders = () => {
  if (typeof document === 'undefined') return;
  const styleId = 'global-crisp-borders';
  if (document.getElementById(styleId)) return;
  const style = document.createElement('style');
  style.id = styleId;
  style.textContent = [
    '.border-slate-200\\/80, .border-slate-200\\/70, .border-slate-200\\/60, .border-slate-200 { border-color: #CBD5E1 !important; }',
    'thead.border-b, thead th, .border-b.border-slate-100, .border-b.border-slate-200 { border-bottom-color: #CBD5E1 !important; }',
    '.divide-slate-100 > :not([hidden]) ~ :not([hidden]), .divide-slate-200 > :not([hidden]) ~ :not([hidden]), tbody.divide-y > tr { border-top-color: #E2E8F0 !important; }',
    '.border-r.border-slate-200, .border-r.border-slate-100, .border-b.border-slate-100 { border-color: #CBD5E1 !important; }',
    'input.border-\\[\\#E5E7EB\\], input.border-slate-200, select.border-\\[\\#E5E7EB\\], select.border-slate-200 { border-color: #CBD5E1 !important; }'
  ].join('\n');
  document.head.appendChild(style);
};
injectGlobalBorders();

function App() {
  if (
    window.location.hostname !== "localhost" &&
    window.location.hostname !== "127.0.0.1" &&
    window.location.hostname !== "whatsapp.naavya.ai"
  ) {
    window.location.replace("https://whatsapp.naavya.ai" + window.location.pathname + window.location.search);
    return null;
  }

  return (
    <Provider store={store}>
      
      <RouterProvider router={router} />
    </Provider>
  );
}

export default App;