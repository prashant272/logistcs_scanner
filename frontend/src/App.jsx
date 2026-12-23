import React, { useState, Suspense, lazy } from 'react';
import { BrowserRouter as Router, Routes, Route, Navigate, useLocation } from 'react-router-dom';
import axios from 'axios';
import AdBanner from './components/shared/AdBanner';

// Global Axios Interceptor for handling 401 Unauthorized
axios.interceptors.response.use(
  (response) => response,
  (error) => {
    if (error.response && error.response.status === 401) {
      // Do not redirect if the error is from a login request
      if (error.config && error.config.url && error.config.url.includes('/login')) {
        return Promise.reject(error);
      }

      if (window.location.pathname.startsWith('/admin')) {
        const role = sessionStorage.getItem('adminRole');
        sessionStorage.removeItem('adminToken');
        if (role === 'RM') {
          window.location.href = '/rm-login';
        } else {
          window.location.href = '/admin/login';
        }
      } else if (window.location.pathname.startsWith('/rm-login')) {
        sessionStorage.removeItem('adminToken');
        window.location.href = '/rm-login';
      } else {
        localStorage.removeItem('userToken');
        window.location.href = '/login';
      }
    }
    return Promise.reject(error);
  }
);

// Global Date Input Click Handler (Open Picker)
document.addEventListener('click', (e) => {
  if (e.target && e.target.tagName === 'INPUT' && e.target.type === 'date') {
    try {
      e.target.showPicker();
    } catch (err) {
      // Ignored
    }
  }
});

// Core layout/context components (static import for fast first paint)
import Navbar from './components/common/Navbar';
import Footer from './components/common/Footer';
import ScrollRestoration from './components/common/ScrollRestoration';
import ScrollToTopButton from './components/common/ScrollToTopButton';
import WhatsAppButton from './components/common/WhatsAppButton';
import FloatingAIButton from './components/common/FloatingAIButton';
import CartDrawer from './components/public/CartDrawer';
import { CartProvider } from './context/CartContext';
import { AuthProvider, useAuth } from './context/AuthContext';
import { SocketProvider } from './context/SocketContext';
import { Toaster } from 'react-hot-toast';
import { LocationProvider } from './services/LocationService';
import { PricingProvider } from './services/PricingService';
import { EnquiryProvider } from './services/EnquiryService';

// Core pages (static import for fast initial load)
import Home from './pages/public/Home';
import About from './pages/public/About';
import Contact from './pages/public/Contact';
import Login from './pages/public/Login';
import Register from './pages/public/Register';
import SearchPrice from './components/public/SearchPrice';
import SearchResults from './pages/public/SearchResults';

// Lazy loaded public pages

const VendorNetwork = lazy(() => import('./pages/public/VendorNetwork'));
const VendorPublicProfile = lazy(() => import('./pages/public/VendorPublicProfile'));
const TrackShipment = lazy(() => import('./pages/public/TrackShipment'));
const TrackPtl = lazy(() => import('./pages/public/TrackPtl'));
const Terms = lazy(() => import('./pages/public/Terms'));
const Privacy = lazy(() => import('./pages/public/Privacy'));
const Refund = lazy(() => import('./pages/public/Refund'));
const Support = lazy(() => import('./pages/public/Support'));
const DownloadApp = lazy(() => import('./pages/public/DownloadApp'));
const PartnerCreditProgram = lazy(() => import('./pages/public/PartnerCreditProgram'));
const QuickPlanCheckout = lazy(() => import('./pages/public/QuickPlanCheckout'));


// Lazy loaded customer pages


const CustomerDashboard = lazy(() => import('./pages/customer/CustomerDashboard'));
const CustomerMainDashboard = lazy(() => import('./pages/customer/CustomerMainDashboard'));
const CustomerEnquiriesTab = lazy(() => import('./components/customer/CustomerEnquiriesTab'));
const CustomerComplaintsTab = lazy(() => import('./components/customer/CustomerComplaintsTab'));
const CustomerProfileTab = lazy(() => import('./components/customer/CustomerProfileTab'));

// Lazy loaded vendor pages
const VendorAuth = lazy(() => import('./pages/vendor/VendorAuth'));
const VendorDashboard = lazy(() => import('./pages/vendor/VendorDashboard'));
const VendorDashboardMain = lazy(() => import('./components/vendor/VendorDashboardMain'));
const VendorEnquiriesTab = lazy(() => import('./components/vendor/VendorEnquiriesTab'));
const VendorBookingsTab = lazy(() => import('./components/vendor/VendorBookingsTab'));
const VendorPricingTab = lazy(() => import('./components/vendor/VendorPricingTab'));
const VendorBulkImportTab = lazy(() => import('./components/vendor/VendorBulkImportTab'));
const VendorProfileTab = lazy(() => import('./components/vendor/VendorProfileTab'));
const FinanceSection = lazy(() => import('./components/vendor/FinanceSection'));
const PricingPlans = lazy(() => import('./pages/common/PricingPlans'));
const VendorComplaintsTab = lazy(() => import('./components/vendor/VendorComplaintsTab'));
const FinanceForm = lazy(() => import('./pages/common/FinanceForm'));
const FinanceDashboard = lazy(() => import('./pages/common/FinanceDashboard'));
const UploadInvoiceTab = lazy(() => import('./components/common/UploadInvoiceTab'));
const CreditInvoicesTab = lazy(() => import('./components/common/CreditInvoicesTab'));
const WalletLedgerTab = lazy(() => import('./components/common/WalletLedgerTab'));
const VendorContactListTab = lazy(() => import('./components/vendor/VendorContactListTab'));
const VendorUpdates = lazy(() => import('./pages/vendor/Updates'));
const VendorAIChatTab = lazy(() => import('./components/vendor/VendorAIChatTab'));
const VendorCRMTab = lazy(() => import('./components/vendor/crm'));

// Lazy loaded admin pages
const AdminLogin = lazy(() => import('./pages/admin/AdminLogin'));
const RMLogin = lazy(() => import('./pages/admin/RMLogin'));
const AdminDashboard = lazy(() => import('./pages/admin/AdminDashboard'));
const SystemUpdates = lazy(() => import('./pages/admin/SystemUpdates'));
const RMActivity = lazy(() => import('./pages/admin/RMActivity'));
const AdminDashboardMain = lazy(() => import('./components/admin/AdminDashboardMain'));
const MenuManagement = lazy(() => import('./pages/admin/MenuManagement'));
const CustomerManagement = lazy(() => import('./pages/admin/CustomerManagement'));
const VendorPricingManagement = lazy(() => import('./pages/admin/VendorPricingManagement'));
const ViaPricingManagement = lazy(() => import('./pages/admin/ViaPricingManagement'));
const PlanManagement = lazy(() => import('./pages/admin/PlanManagement'));
const CouponManagement = lazy(() => import('./pages/admin/CouponManagement'));
const OrderManagement = lazy(() => import('./pages/admin/OrderManagement'));
const VendorManagement = lazy(() => import('./pages/admin/VendorManagement'));
const BulkEmail = lazy(() => import('./pages/admin/BulkEmail'));
const LocationMaster = lazy(() => import('./pages/admin/LocationMaster'));
const AdminComplaints = lazy(() => import('./pages/admin/AdminComplaints'));
const AdminAiLeads = lazy(() => import('./pages/admin/AdminAiLeads'));
const AdminInquiryListing = lazy(() => import('./pages/admin/AdminInquiryListing'));
const AddRM = lazy(() => import('./pages/admin/AddRM'));
const AdminFinanceListing = lazy(() => import('./pages/admin/AdminFinanceListing'));
const AdminEnquiriesTab = lazy(() => import('./pages/admin/AdminEnquiriesTab'));
const AdminUpgradationRequests = lazy(() => import('./pages/admin/AdminUpgradationRequests'));
const AdminInvoiceRequests = lazy(() => import('./pages/admin/AdminInvoiceRequests'));
const AdminRechargeRequests = lazy(() => import('./pages/admin/AdminRechargeRequests'));
const DelhiverySettings = lazy(() => import('./pages/admin/DelhiverySettings'));
const AdminPtlBookings = lazy(() => import('./pages/admin/AdminPtlBookings'));
const AdminRoleUpdate = lazy(() => import('./pages/admin/AdminRoleUpdate'));
const ManualTracking = lazy(() => import('./pages/admin/ManualTracking'));
const AdminPlanInvoicesTab = lazy(() => import('./pages/admin/AdminPlanInvoicesTab'));
const AdminPopups = lazy(() => import('./pages/admin/AdminPopups'));
const AdminAds = lazy(() => import('./pages/admin/AdminAds'));
const GlobalPopup = lazy(() => import('./components/common/GlobalPopup'));
const PtlBookingsTab = lazy(() => import('./components/common/PtlBookingsTab'));
const DelhiveryCalculator = lazy(() => import('./pages/public/DelhiveryCalculator'));
const DelhiveryCreateOrder = lazy(() => import('./pages/public/DelhiveryCreateOrder'));

// Loading Fallback Component
const PageLoader = () => (
  <div className="min-h-screen flex items-center justify-center bg-dark-900 text-white flex-col">
    <div className="w-12 h-12 border-4 border-[#0066FF] border-t-transparent rounded-full animate-spin"></div>
    <p className="mt-4 text-[#0066FF] font-bold animate-pulse">Loading...</p>
  </div>
);

const PrivateRoute = ({ children }) => {
  const token = sessionStorage.getItem('adminToken');
  return token ? children : <Navigate to="/admin/login" />;
};

const VendorPrivateRoute = ({ children }) => {
  const { user, loading } = useAuth();

  if (loading) {
    return <div className="text-white text-center py-20 font-bold">Loading...</div>;
  }

  if (!user || user.role !== 'vendor') {
    return <Navigate to="/vendor-auth" replace state={{ error: 'If you are not a registered user, please register' }} />;
  }

  return children;
};

const CustomerPrivateRoute = ({ children }) => {
  const { user, loading } = useAuth();

  if (loading) {
    return <div className="text-white text-center py-20 font-bold">Loading...</div>;
  }

  if (!user || user.role !== 'customer') {
    return <Navigate to="/login" replace state={{ error: 'If you are not a registered user, please register' }} />;
  }

  return children;
};

const PublicAdBanner = () => {
  const location = useLocation();
  // Do not show banner on Home page or Search Results (Search Results has its own inline placement)
  if (location.pathname === '/' || location.pathname === '/search-results') return null;
  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-4">
      <AdBanner pageUrl={location.pathname} placement="top" />
    </div>
  );
};

function App() {
  return (
    <AuthProvider>
      <SocketProvider>
        <LocationProvider>
          <PricingProvider>
            <EnquiryProvider>
              <CartProvider>
                <Toaster position="top-right" />
                <Router>
                  <ScrollRestoration />
                  <ScrollToTopButton />
                  <FloatingAIButton />
                  <WhatsAppButton />
                  <GlobalPopup />
                  <Suspense fallback={<PageLoader />}>
                    <Routes>
                      {/* Admin Routes (No Navbar/Footer) */}
                      <Route path="/admin/login" element={<AdminLogin />} />
                      <Route path="/rm-login" element={<RMLogin />} />
                      <Route path="/admin" element={<PrivateRoute><AdminDashboard /></PrivateRoute>}>
                        <Route path="dashboard" element={<AdminDashboardMain />} />
                        <Route path="search-price" element={<SearchPrice isDashboard={true} />} />
                        <Route path="search-results" element={<SearchResults />} />
                        <Route path="menu" element={<MenuManagement />} />
                        <Route path="orders" element={<OrderManagement />} />
                        <Route path="vendors" element={<VendorManagement />} />
                        <Route path="bulk-email" element={<BulkEmail />} />
                        <Route path="popups" element={<AdminPopups />} />
                        <Route path="ads" element={<AdminAds />} />
                        <Route path="customers" element={<CustomerManagement />} />
                        <Route path="enquiries" element={<AdminEnquiriesTab />} />
                        <Route path="ai-leads" element={<AdminAiLeads />} />

                        {/* Reports routes */}
                        <Route path="reports/vendor-pricing" element={<VendorPricingManagement />} />
                        <Route path="reports/add-pricing" element={<VendorPricingManagement />} />
                        <Route path="reports/add-via-pricing" element={<ViaPricingManagement />} />
                        <Route path="reports/add-plan" element={<PlanManagement />} />
                        <Route path="reports/add-coupon" element={<CouponManagement />} />
                        <Route path="reports/inquiry-listing" element={<AdminInquiryListing />} />
                        <Route path="reports/add-rm" element={<AddRM />} />
                        <Route path="reports/activity-rm" element={<RMActivity />} />
                        <Route path="reports/bulk-import" element={<div className="p-6 bg-white rounded-2xl shadow-sm text-slate-800"><h2 className="text-xl font-bold mb-4">Bulk Import</h2><p className="text-slate-500">Bulk data import tool.</p></div>} />

                        {/* Location Master */}
                        <Route path="location-master" element={<LocationMaster />} />
                        <Route path="finance-enquiry-list" element={<AdminFinanceListing />} />

                        {/* Request Management */}
                        <Route path="invoice-request" element={<AdminInvoiceRequests />} />
                        <Route path="recharge-requests" element={<AdminRechargeRequests />} />
                        <Route path="reports/plan-invoices" element={<AdminPlanInvoicesTab />} />
                        <Route path="upgrade-requests" element={<AdminUpgradationRequests />} />

                        {/* Other sections */}
                        <Route path="complaints" element={<AdminComplaints />} />
                        <Route path="role-update" element={<AdminRoleUpdate />} />
                        <Route path="vendor-updates" element={<SystemUpdates />} />
                        <Route path="cms-settings" element={<div className="p-6 bg-white rounded-2xl shadow-sm text-slate-800"><h2 className="text-xl font-bold mb-4">CMS Settings</h2><p className="text-slate-500">Content Management System settings.</p></div>} />

                        {/* PTL Delivery */}
                        <Route path="delhivery-settings" element={<DelhiverySettings />} />
                        <Route path="manual-tracking" element={<ManualTracking />} />
                        <Route path="ptl-bookings" element={<AdminPtlBookings />} />
                        <Route path="ptl-calculator" element={<DelhiveryCalculator isDashboard={true} />} />
                        <Route path="ptl-calculator/order" element={<DelhiveryCreateOrder isDashboard={true} />} />
                      </Route>

                      {/* Customer Dashboard Routes (No Navbar/Footer) */}
                      <Route path="/customer" element={<CustomerPrivateRoute><CustomerDashboard /></CustomerPrivateRoute>}>
                        <Route index element={<Navigate to="/customer/dashboard" replace />} />
                        <Route path="dashboard" element={<CustomerMainDashboard />} />
                        <Route path="ai-assistant" element={<VendorAIChatTab />} />
                        <Route path="search-price" element={<SearchPrice isDashboard={true} />} />
                        <Route path="search-results" element={<SearchResults />} />
                        <Route path="direct-enquiry" element={<CustomerEnquiriesTab title="Direct Enquiry" type="direct" />} />
                        <Route path="my-enquiry" element={<CustomerEnquiriesTab title="My Enquiry" type="my" />} />
                        <Route path="ptl-bookings" element={<PtlBookingsTab />} />

                        <Route path="ptl-calculator" element={<DelhiveryCalculator isDashboard={true} />} />
                        <Route path="ptl-calculator/order" element={<DelhiveryCreateOrder isDashboard={true} />} />
                        <Route path="plans" element={<PricingPlans />} />
                        <Route path="finance" element={<FinanceForm />} />
                        <Route path="finance-list" element={<FinanceDashboard />} />
                        <Route path="upload-invoice" element={<UploadInvoiceTab />} />
                        <Route path="credit-invoices" element={<CreditInvoicesTab />} />
                        <Route path="wallet-ledger" element={<WalletLedgerTab />} />
                        <Route path="complaint" element={<CustomerComplaintsTab />} />
                        <Route path="profile" element={<CustomerProfileTab />} />
                      </Route>

                      {/* Vendor Routes (No Navbar/Footer) */}
                      <Route path="/vendor" element={<VendorPrivateRoute><VendorDashboard /></VendorPrivateRoute>}>
                        <Route index element={<Navigate to="/vendor/dashboard" replace />} />
                        <Route path="dashboard" element={<VendorDashboardMain />} />
                        <Route path="search-price" element={<SearchPrice isDashboard={true} />} />
                        <Route path="search-results" element={<SearchResults />} />
                        <Route path="my-enquiries" element={<VendorEnquiriesTab title="My Enquiries" type="my" />} />
                        <Route path="direct-enquiries" element={<VendorEnquiriesTab title="Direct Enquiries" type="direct" />} />
                        <Route path="b2b-enquiries" element={<VendorEnquiriesTab title="B2B Enquiries" type="b2b" />} />
                        <Route path="crm" element={<VendorCRMTab />} />
                        <Route path="direct-booking" element={<VendorBookingsTab title="Direct Bookings" type="direct" />} />
                        <Route path="my-bookings" element={<VendorBookingsTab title="My Bookings" type="my" />} />
                        <Route path="ptl-bookings" element={<PtlBookingsTab />} />
                        <Route path="ptl-calculator" element={<DelhiveryCalculator isDashboard={true} />} />
                        <Route path="ptl-calculator/order" element={<DelhiveryCreateOrder isDashboard={true} />} />
                        <Route path="my-pricing" element={<VendorPricingTab />} />
                        <Route path="finance" element={<FinanceForm />} />
                        <Route path="finance-list" element={<FinanceDashboard />} />
                        <Route path="upload-invoice" element={<UploadInvoiceTab />} />
                        <Route path="credit-invoices" element={<CreditInvoicesTab />} />
                        <Route path="wallet-ledger" element={<WalletLedgerTab />} />
                        <Route path="bulk-import" element={<VendorBulkImportTab />} />
                        <Route path="view-profile" element={<VendorProfileTab />} />
                        <Route path="upgrade" element={<PricingPlans />} />
                        <Route path="contact-vendor-list" element={<VendorContactListTab />} />
                        <Route path="updates" element={<VendorUpdates />} />
                        <Route path="ai-assistant" element={<VendorAIChatTab />} />
                        <Route path="complaint" element={<VendorComplaintsTab />} />
                      </Route>

                      {/* Public Routes */}
                      <Route path="*" element={
                        <div className="flex flex-col min-h-screen bg-dark-900 text-white font-sans">
                          <Navbar />
                          <CartDrawer />
                          <main className="flex-grow">
                            <PublicAdBanner />
                            <Routes>
                              <Route path="/" element={<Home />} />

                              <Route path="/about" element={<About />} />
                              <Route path="/contact" element={<Contact />} />
                              <Route path="/login" element={<Login />} />
                              <Route path="/register" element={<Register />} />
                              <Route path="/vendor-network" element={<VendorNetwork />} />
                              <Route path="/vendor-network/profile/:id" element={<VendorPublicProfile />} />
                              <Route path="/track" element={<TrackShipment />} />
                              <Route path="/track-ptl" element={<TrackPtl />} />
                              <Route path="/ptl-calculator" element={<DelhiveryCalculator />} />
                              <Route path="/ptl-calculator/order" element={<DelhiveryCreateOrder />} />
                              <Route path="/search-results" element={<SearchResults />} />
                              <Route path="/terms" element={<Terms />} />
                              <Route path="/privacy" element={<Privacy />} />
                              <Route path="/refund" element={<Refund />} />
                              <Route path="/support" element={<Support />} />
                              <Route path="/download-app" element={<DownloadApp />} />
                              <Route path="/partner-credit-program" element={<PartnerCreditProgram />} />
                              <Route path="/buy-549-plan" element={<QuickPlanCheckout />} />
                              <Route path="/ai-assistant" element={<div className="pt-24 pb-8 px-4 max-w-6xl mx-auto"><VendorAIChatTab /></div>} />

                              <Route path="/upgrade" element={<CustomerPrivateRoute><PricingPlans /></CustomerPrivateRoute>} />
                              <Route path="/vendor-auth" element={<VendorAuth />} />
                              <Route path="*" element={<Navigate to="/" replace />} />
                            </Routes>
                          </main>
                          <Footer />
                        </div>
                      } />
                    </Routes>
                  </Suspense>
                </Router>
              </CartProvider>
            </EnquiryProvider>
          </PricingProvider>
        </LocationProvider>
      </SocketProvider>
    </AuthProvider>
  );
}

export default App;
