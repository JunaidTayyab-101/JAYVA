import { useEffect } from 'react';
import { Link, Route, Routes, useLocation } from 'react-router-dom';
import Layout from './components/Layout.jsx';
import Home from './pages/Home.jsx';
import { CategoriesPage, ProductsPage, SearchPage } from './pages/Shop.jsx';
import ProductDetail from './pages/ProductDetail.jsx';
import AccountTypePage from './pages/Join.jsx';
import { CartPage, CheckoutPage, OrderConfirmationPage } from './pages/CartCheckout.jsx';
import {
  AccountLayout, DashboardPage, ForgotPasswordPage, LoginPage,
  MyOrdersPage, MyReturnsPage, OrderDetailsPage, ProfilePage, RegisterPage, WishlistPage,
} from './pages/Account.jsx';
import {
  AdminCategoriesPage, AdminCustomersPage, AdminDashboardPage, AdminLayout,
  AdminLoginPage, AdminOrdersPage, AdminPaymentMethodPage, AdminPayoutsPage, AdminProductsPage, AdminReturnsPage, AdminSettingsPage, AdminShopsPage,
} from './pages/Admin.jsx';
import { trackVisit } from './lib/api.js';
import {
  PublicShopPage, SellLandingPage, SellerDashboardPage, SellerEarningsPage,
  SellerLayout, SellerLoginPage, SellerOrdersPage, SellerProductsPage,
  SellerRegisterPage, SellerReturnsPage, SellerSettingsPage,
} from './pages/Seller.jsx';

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
          <Route path="login" element={<LoginPage />} />
          <Route path="register" element={<RegisterPage />} />
          <Route path="forgot-password" element={<ForgotPasswordPage />} />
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
    </>
  );
}
