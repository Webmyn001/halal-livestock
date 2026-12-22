import { Navigate, Route, Routes } from 'react-router-dom';
import { InstallPrompt } from './components/common/InstallPrompt';
import { PushPrompt } from './components/common/PushPrompt';
import { Footer } from './components/layout/Footer';
import { dashboardPath, Navbar } from './components/layout/Navbar';
import { ProtectedRoute } from './components/ProtectedRoute';
import { Spinner } from './components/common/Button';
import { useAuth } from './hooks/useAuth';
import { NotFoundPage } from './pages/NotFound';
import { NotificationsPage } from './pages/NotificationsPage';
import { OrderDetailPage } from './pages/OrderDetailPage';
import { OrdersPage } from './pages/OrdersPage';
import { CheckoutMockPage } from './pages/CheckoutMockPage';
import { PaymentSuccessPage } from './pages/PaymentSuccessPage';
import { BuyerDashboardPage } from './pages/buyer/BuyerDashboard';
import { FarmerDashboardPage } from './pages/farmer/FarmerDashboard';
import { PostLivestockPage } from './pages/farmer/PostLivestock';
import { VerifyFarmPage } from './pages/farmer/VerifyFarmPage';
import { DeliveriesPage } from './pages/driver/DeliveriesPage';
import { AdminConsolePage } from './pages/admin/AdminConsolePage';
import { AgentDashboardPage } from './pages/agent/AgentDashboard';
import { ContactPage } from './pages/public/Contact';
import { ForgotPasswordPage } from './pages/public/ForgotPassword';
import { HomePage } from './pages/public/Home';
import { HowItWorksPage } from './pages/public/HowItWorks';
import { ListingDetailPage } from './pages/public/ListingDetail';
import { LoginPage } from './pages/public/Login';
import { MarketplacePage } from './pages/public/Marketplace';
import { SupplierProfilePage } from './pages/public/SupplierProfile';
import { RegisterPage } from './pages/public/Register';
import { ResetPasswordPage } from './pages/public/ResetPassword';
import { VerifyEmailPage } from './pages/public/VerifyEmail';

/** Keeps signed-in users away from the login/register screens. */
function GuestRoute({ children }: { children: React.ReactNode }) {
  const { status, user } = useAuth();

  if (status === 'loading') {
    return (
      <div className="grid min-h-[50vh] place-items-center text-brand-600">
        <Spinner className="size-8" />
      </div>
    );
  }

  return status === 'authenticated' && user ? <Navigate to={dashboardPath(user.role)} replace /> : <>{children}</>;
}

export default function App() {
  return (
    <div className="flex min-h-dvh flex-col">
      <Navbar />
      <main className="flex-1">
        <Routes>
          <Route path="/" element={<HomePage />} />
          <Route path="/marketplace" element={<MarketplacePage />} />
          <Route path="/suppliers/:id" element={<SupplierProfilePage />} />
          <Route path="/marketplace/:id" element={<ListingDetailPage />} />
          <Route path="/how-it-works" element={<HowItWorksPage />} />
          <Route path="/contact" element={<ContactPage />} />
          <Route
            path="/login"
            element={
              <GuestRoute>
                <LoginPage />
              </GuestRoute>
            }
          />
          <Route
            path="/register"
            element={
              <GuestRoute>
                <RegisterPage />
              </GuestRoute>
            }
          />
          <Route path="/verify-email" element={<VerifyEmailPage />} />
          <Route
            path="/forgot-password"
            element={
              <GuestRoute>
                <ForgotPasswordPage />
              </GuestRoute>
            }
          />
          <Route path="/reset-password" element={<ResetPasswordPage />} />
          <Route path="/checkout/mock" element={<CheckoutMockPage />} />
          <Route
            path="/orders/return"
            element={
              <ProtectedRoute roles={['buyer']}>
                <PaymentSuccessPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/notifications"
            element={
              <ProtectedRoute roles={['buyer', 'farmer', 'admin', 'agent']}>
                <NotificationsPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/orders"
            element={
              <ProtectedRoute roles={['buyer', 'farmer', 'agent']}>
                <OrdersPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/orders/:id"
            element={
              <ProtectedRoute roles={['buyer', 'farmer', 'driver', 'admin', 'agent']}>
                <OrderDetailPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/buyer/dashboard"
            element={
              <ProtectedRoute roles={['buyer']}>
                <BuyerDashboardPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/farmer/dashboard"
            element={
              <ProtectedRoute roles={['farmer']}>
                <FarmerDashboardPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/farmer/post-livestock"
            element={
              <ProtectedRoute roles={['farmer']}>
                <PostLivestockPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/farmer/verify-farm"
            element={
              <ProtectedRoute roles={['farmer']}>
                <VerifyFarmPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/deliveries"
            element={
              <ProtectedRoute roles={['driver']}>
                <DeliveriesPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/agent/dashboard"
            element={
              <ProtectedRoute roles={['agent']}>
                <AgentDashboardPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/admin/dashboard"
            element={
              <ProtectedRoute roles={['admin']}>
                <AdminConsolePage />
              </ProtectedRoute>
            }
          />
          <Route path="*" element={<NotFoundPage />} />
        </Routes>
      </main>
      <Footer />
      <div className="fixed inset-x-0 bottom-0 z-[60] flex flex-col gap-3 p-4 sm:p-5" style={{ paddingBottom: 'max(1rem, env(safe-area-inset-bottom))' }}>
        <PushPrompt />
        <InstallPrompt />
      </div>
    </div>
  );
}
