import { lazy, Suspense, useEffect } from 'react';
import { Link, Route, Routes, useLocation } from 'react-router-dom';
import Layout, { Toast } from './components/Layout.jsx';
import Home from './pages/Home.jsx';
import { CategoriesPage, ProductsPage, SearchPage } from './pages/Shop.jsx';
import ProductDetail from './pages/ProductDetail.jsx';
import AccountTypePage from './pages/Join.jsx';
import { CartPage, CheckoutPage, OrderConfirmationPage } from './pages/CartCheckout.jsx';
import { trackVisit } from './lib/api.js';

const page = (load, name) => lazy(async () => ({ default: (await load())[name] }));
const AccountLayout = page(() => import('./pages/Account.jsx'), 'AccountLayout');
const DashboardPage = page(() => import('./pages/Account.jsx'), 'DashboardPage');
const ForgotPasswordPage = page(() => import('./pages/Account.jsx'), 'ForgotPasswordPage');
const LoginPage = page(() => import('./pages/Account.jsx'), 'LoginPage');
const MyOrdersPage = page(() => import('./pages/Account.jsx'), 'MyOrdersPage');
const MyReturnsPage = page(() => import('./pages/Account.jsx'), 'MyReturnsPage');
const OrderDetailsPage = page(() => import('./pages/Account.jsx'), 'OrderDetailsPage');
const ProfilePage = page(() => import('./pages/Account.jsx'), 'ProfilePage');
const RegisterPage = page(() => import('./pages/Account.jsx'), 'RegisterPage');
const ResetPasswordPage = page(() => import('./pages/Account.jsx'), 'ResetPasswordPage');
const WishlistPage = page(() => import('./pages/Account.jsx'), 'WishlistPage');
const AdminCategoriesPage = page(() => import('./pages/Admin.jsx'), 'AdminCategoriesPage');
const AdminCustomersPage = page(() => import('./pages/Admin.jsx'), 'AdminCustomersPage');
const AdminDashboardPage = page(() => import('./pages/Admin.jsx'), 'AdminDashboardPage');
const AdminLayout = page(() => import('./pages/Admin.jsx'), 'AdminLayout');
const AdminLoginPage = page(() => import('./pages/Admin.jsx'), 'AdminLoginPage');
const AdminOrdersPage = page(() => import('./pages/Admin.jsx'), 'AdminOrdersPage');
const AdminPaymentMethodPage = page(() => import('./pages/Admin.jsx'), 'AdminPaymentMethodPage');
const AdminPayoutsPage = page(() => import('./pages/Admin.jsx'), 'AdminPayoutsPage');
const AdminProductsPage = page(() => import('./pages/Admin.jsx'), 'AdminProductsPage');
const AdminReturnsPage = page(() => import('./pages/Admin.jsx'), 'AdminReturnsPage');
const AdminSettingsPage = page(() => import('./pages/Admin.jsx'), 'AdminSettingsPage');
const AdminShopsPage = page(() => import('./pages/Admin.jsx'), 'AdminShopsPage');
const PublicShopPage = page(() => import('./pages/Seller.jsx'), 'PublicShopPage');
const SellLandingPage = page(() => import('./pages/Seller.jsx'), 'SellLandingPage');
const SellerDashboardPage = page(() => import('./pages/Seller.jsx'), 'SellerDashboardPage');
const SellerEarningsPage = page(() => import('./pages/Seller.jsx'), 'SellerEarningsPage');
const SellerLayout = page(() => import('./pages/Seller.jsx'), 'SellerLayout');
const SellerLoginPage = page(() => import('./pages/Seller.jsx'), 'SellerLoginPage');
const SellerOrdersPage = page(() => import('./pages/Seller.jsx'), 'SellerOrdersPage');
const SellerProductsPage = page(() => import('./pages/Seller.jsx'), 'SellerProductsPage');
const SellerRegisterPage = page(() => import('./pages/Seller.jsx'), 'SellerRegisterPage');
const SellerReturnsPage = page(() => import('./pages/Seller.jsx'), 'SellerReturnsPage');
const SellerSettingsPage = page(() => import('./pages/Seller.jsx'), 'SellerSettingsPage');

function ScrollToTop() {
  const { pathname } = useLocation();
  useEffect(() => { window.scrollTo({ top: 0 }); }, [pathname]);
  // Visitor count (anonymous): Admin pages count nahi hote.
  useEffect(() => {
    if (!pathname.startsWith('/admin')) trackVisit(pathname);
  }, [pathname]);
  return null;
}

function NotFound() {
  return (
    <div className="mx-auto max-w-3xl px-4 py-20 text-center">
      <p className="font-display text-7xl font-semibold text-brass">404</p>
      <h1 className="mt-4 font-display text-4xl font-semibold text-emerald">This page wandered off</h1>
      <p className="mt-3 text-charcoal/65">The page you are looking for does not exist on JAYVA.</p>
      <Link to="/" className="btn-primary mt-7">Back to homepage</Link>
    </div>
  );
}

export default function App() {
  return (
    <>
      <ScrollToTop />
      <Toast />
      <Suspense fallback={<p className="mx-auto max-w-5xl px-4 py-10 text-sm text-emerald" role="status">Loading page…</p>}>
      <Routes>
        <Route path="admin/login" element={<AdminLoginPage />} />
        <Route path="admin" element={<AdminLayout />}>
          <Route index element={<AdminDashboardPage />} />
          <Route path="products" element={<AdminProductsPage />} />
          <Route path="categories" element={<AdminCategoriesPage />} />
          <Route path="orders" element={<AdminOrdersPage />} />
          <Route path="returns" element={<AdminReturnsPage />} />
          <Route path="customers" element={<AdminCustomersPage />} />
          <Route path="shops" element={<AdminShopsPage />} />
          <Route path="payouts" element={<AdminPayoutsPage />} />
          <Route path="payment-method" element={<AdminPaymentMethodPage />} />
          <Route path="settings" element={<AdminSettingsPage />} />
        </Route>
        <Route path="join" element={<AccountTypePage />} />
        <Route path="account-type" element={<AccountTypePage />} />
        <Route path="seller/register" element={<SellerRegisterPage />} />
        <Route path="seller/login" element={<SellerLoginPage />} />
        <Route path="seller" element={<SellerLayout />}>
          <Route index element={<SellerDashboardPage />} />
          <Route path="products" element={<SellerProductsPage />} />
          <Route path="orders" element={<SellerOrdersPage />} />
          <Route path="returns" element={<SellerReturnsPage />} />
          <Route path="earnings" element={<SellerEarningsPage />} />
          <Route path="settings" element={<SellerSettingsPage />} />
        </Route>
        <Route path="login" element={<LoginPage />} />
        <Route path="register" element={<RegisterPage />} />
        <Route path="forgot-password" element={<ForgotPasswordPage />} />
        <Route path="reset-password" element={<ResetPasswordPage />} />
        <Route element={<Layout />}>
          <Route path="sell" element={<SellLandingPage />} />
          <Route path="shop/:slug" element={<PublicShopPage />} />
          <Route index element={<Home />} />
          <Route path="products" element={<ProductsPage />} />
          <Route path="product/:slug" element={<ProductDetail />} />
          <Route path="categories" element={<CategoriesPage />} />
          <Route path="search" element={<SearchPage />} />
          <Route path="cart" element={<CartPage />} />
          <Route path="checkout" element={<CheckoutPage />} />
          <Route path="order-confirmation" element={<OrderConfirmationPage />} />
          <Route path="account" element={<AccountLayout />}>
            <Route index element={<DashboardPage />} />
            <Route path="orders" element={<MyOrdersPage />} />
            <Route path="orders/:orderNumber" element={<OrderDetailsPage />} />
            <Route path="returns" element={<MyReturnsPage />} />
            <Route path="wishlist" element={<WishlistPage />} />
            <Route path="profile" element={<ProfilePage />} />
          </Route>
          <Route path="*" element={<NotFound />} />
        </Route>
      </Routes>
      </Suspense>
    </>
  );
}
