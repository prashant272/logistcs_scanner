'use client';
import React, { useState, useEffect, useCallback } from 'react';
import axios from 'axios';
import useInfiniteScroll from '../../hooks/useInfiniteScroll';
import {
  ShieldCheck, Truck, Mail, Phone, MapPin, Building, Calendar,
  Search, ExternalLink, LogIn, CheckCircle2, AlertCircle, Upload, RefreshCw, Plus, X, Loader2, Activity, Edit, Download, ChevronDown,
  Wallet, IndianRupee, ArrowUpRight, ArrowDownRight, Clock
} from 'lucide-react';
import * as XLSX from 'xlsx';
import { COUNTRIES } from '../../utils/countries';
import { isPlanActive, isAnyActivePaidPlan, formatPlanDate } from '../../utils/planHelpers';

const getCountryFromPhone = (phone) => {
  if (!phone) return '';
  const p = phone.replace(/\D/g, ''); // digits only
  const pWithPlus = phone.replace(/\s+/g, ''); // remove spaces
  
  if (!pWithPlus.startsWith('+') && p.length === 10) {
    return 'India';
  }
  
  // Sort countries by code length descending to match longest code first (e.g. +1-264 before +1)
  const sortedCountries = [...COUNTRIES].sort((a, b) => b.code.length - a.code.length);
  for (const country of sortedCountries) {
    // Remove dashes from country code for comparison
    const code = country.code.replace(/-/g, '');
    if (pWithPlus.startsWith(code)) {
      return country.name;
    }
  }
  return '';
};

const formatDateTimeLocal = (dateString) => {
  if (!dateString) return '';
  const d = new Date(dateString);
  if (isNaN(d.getTime())) return '';
  const pad = (n) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
};

const VendorManagement = () => {
  const [vendors, setVendors] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [searchQuery, setSearchQuery] = useState('');
  const [debouncedSearchQuery, setDebouncedSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState('All Status');
  const [serviceFilter, setServiceFilter] = useState([]);
  const [showServiceDropdown, setShowServiceDropdown] = useState(false);
  const [uploadingVendorId, setUploadingVendorId] = useState(null);
  const [rms, setRms] = useState([]);
  const [plans, setPlans] = useState([]);
  const [assigningRmId, setAssigningRmId] = useState(null);
  const [updatingPlanId, setUpdatingPlanId] = useState(null);
  const [updatingLimitId, setUpdatingLimitId] = useState(null);

  const toggleService = (s) => setServiceFilter(prev => prev.includes(s) ? prev.filter(x => x !== s) : [...prev, s]);

  // Activity Modal State (Vendor Enquiries History)
  const [activityModalOpen, setActivityModalOpen] = useState(false);
  const [activityData, setActivityData] = useState(null);
  const [loadingActivity, setLoadingActivity] = useState(false);

  // System Log Modal State (Vendor Profile/Admin Action History)
  const [systemLogModalOpen, setSystemLogModalOpen] = useState(false);
  const [systemLogData, setSystemLogData] = useState(null);
  const [loadingSystemLog, setLoadingSystemLog] = useState(false);
  const [systemLogVendorName, setSystemLogVendorName] = useState('');

  const [page, setPage] = useState(1);
  const [hasMore, setHasMore] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [downloadingExcel, setDownloadingExcel] = useState(false);

  // Bulk Upload State
  const fileInputRef = React.useRef(null);
  const [bulkVendorsData, setBulkVendorsData] = useState([]);
  const [isBulkModalOpen, setIsBulkModalOpen] = useState(false);
  const [bulkLimitType, setBulkLimitType] = useState('preApproved'); // 'preApproved' or 'walletBalance'
  const [bulkUploading, setBulkUploading] = useState(false);
  
  // Column Mapping State
  const [isColumnMappingModalOpen, setIsColumnMappingModalOpen] = useState(false);
  const [bulkRawData, setBulkRawData] = useState([]);
  const [bulkHeaders, setBulkHeaders] = useState([]);
  const [selectedEmailColumn, setSelectedEmailColumn] = useState('');
  const [selectedAmountColumn, setSelectedAmountColumn] = useState('');

  // Add Vendor Modal State
  const [showAddModal, setShowAddModal] = useState(false);
  const [addingVendor, setAddingVendor] = useState(false);
  const [addFormData, setAddFormData] = useState({
    name: '', email: '', password: '', phone: '', company: '', country: '', state: '', city: ''
  });

  // Edit Vendor Modal State
  const [showEditModal, setShowEditModal] = useState(false);
  const [editingVendor, setEditingVendor] = useState(false);
  const [editVendorId, setEditVendorId] = useState(null);
  const [editFormData, setEditFormData] = useState({
    company: '', email: '', phone: '', country: '', services: [], vendorTypes: [], createdAt: '', approvedAt: ''
  });

  // Credit Vendor Modal State
  const [showCreditModal, setShowCreditModal] = useState(false);
  const [creditingVendor, setCreditingVendor] = useState(false);
  const [creditVendorId, setCreditVendorId] = useState(null);
  const [creditFormData, setCreditFormData] = useState({
    takesCreditDays: 0, givesCreditDays: 0
  });

  // Wallet Management Modal State
  const [showWalletModal, setShowWalletModal] = useState(false);
  const [walletVendor, setWalletVendor] = useState(null);
  const [walletBalance, setWalletBalance] = useState(0);
  const [walletTransactions, setWalletTransactions] = useState([]);
  const [loadingWallet, setLoadingWallet] = useState(false);
  const [walletAction, setWalletAction] = useState('Credit'); // 'Credit' | 'Debit'
  const [walletAmount, setWalletAmount] = useState('');
  const [walletReason, setWalletReason] = useState('');
  const [submittingWallet, setSubmittingWallet] = useState(false);
  const [walletError, setWalletError] = useState('');
  const [walletSuccess, setWalletSuccess] = useState('');

  // Verify Documents Modal State
  const [showVerifyModal, setShowVerifyModal] = useState(false);
  const [verifyingVendor, setVerifyingVendor] = useState(false);
  const [verifyVendorId, setVerifyVendorId] = useState(null);
  const [verifyFormData, setVerifyFormData] = useState({
    gst: '', pan: ''
  });

  // Duplicate Branch Confirm Modal State
  const [showDuplicateModal, setShowDuplicateModal] = useState(false);
  const [duplicateVendorInfo, setDuplicateVendorInfo] = useState(null);
  const [showBranchForm, setShowBranchForm] = useState(false);
  const [branchFormData, setBranchFormData] = useState({
    gst: '', pan: '', address: ''
  });

  useEffect(() => {
    fetchRMs();
    fetchPlans();
  }, []);

  // Debounce search
  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedSearchQuery(searchQuery);
    }, 500);
    return () => clearTimeout(timer);
  }, [searchQuery]);

  const fetchVendors = useCallback(async (targetPage = page, isReset = false) => {
    try {
      if (targetPage === 1) setLoading(true);
      else setLoadingMore(true);
      setError('');
      const token = sessionStorage.getItem('adminToken');
      const { data } = await axios.get(`${process.env.NEXT_PUBLIC_API_BASE_URL}/admin/vendors?page=${targetPage}&limit=10&search=${debouncedSearchQuery}&status=${statusFilter}&service=${serviceFilter.join(',')}`, {
        headers: { Authorization: `Bearer ${token}` }
      });

      if (targetPage === 1 || isReset) {
        setVendors(data.data || []);
      } else {
        setVendors(prev => [...prev, ...(data.data || [])]);
      }
      setHasMore(targetPage < data.totalPages);

      setLoading(false);
      setLoadingMore(false);
    } catch (err) {
      console.error('Error fetching vendors:', err);
      setError(err.response?.data?.message || 'Failed to fetch data');
      setLoading(false);
      setLoadingMore(false);
    }
  }, [debouncedSearchQuery, statusFilter, serviceFilter]);

  // Reset page when search or status changes
  useEffect(() => {
    setPage(1);
    setVendors([]);
    fetchVendors(1, true);
  }, [debouncedSearchQuery, statusFilter, serviceFilter, fetchVendors]);

  // Fetch vendors when page changes
  useEffect(() => {
    if (page > 1) {
      fetchVendors(page);
    }
  }, [page, fetchVendors]);

  const fetchRMs = async () => {
    try {
      const token = sessionStorage.getItem('adminToken');
      const { data } = await axios.get(`${process.env.NEXT_PUBLIC_API_BASE_URL}/rm`, {
        headers: { Authorization: `Bearer ${token}` }
      });
      setRms(data || []);
    } catch (err) {
      console.error('Error fetching RMs:', err);
    }
  };

  const fetchPlans = async () => {
    try {
      const { data } = await axios.get(`${process.env.NEXT_PUBLIC_API_BASE_URL}/plans`);
      setPlans(data || []);
    } catch (err) {
      console.error('Error toggling verification:', err);
    }
  };

  const handleUpdateCredit = async (e) => {
    e.preventDefault();
    if (!creditVendorId) return;

    try {
      setCreditingVendor(true);
      const token = sessionStorage.getItem('adminToken');
      await axios.put(
        `${process.env.NEXT_PUBLIC_API_BASE_URL}/admin/vendors/${creditVendorId}/credit`,
        creditFormData,
        { headers: { Authorization: `Bearer ${token}` } }
      );

      setVendors(prev => prev.map(v =>
        v._id === creditVendorId
          ? { ...v, takesCreditDays: creditFormData.takesCreditDays, givesCreditDays: creditFormData.givesCreditDays }
          : v
      ));

      setShowCreditModal(false);
    } catch (err) {
      console.error('Error updating credit:', err);
      alert(err.response?.data?.message || 'Failed to update credit');
    } finally {
      setCreditingVendor(false);
    }
  };

  const handleViewActivity = async (vendorId) => {
    setLoadingActivity(true);
    setActivityData(null);
    setActivityModalOpen(true);
    try {
      const token = sessionStorage.getItem('adminToken');
      const { data } = await axios.get(`${process.env.NEXT_PUBLIC_API_BASE_URL}/admin/vendor-history/${vendorId}`, {
        headers: { Authorization: `Bearer ${token}` }
      });
      setActivityData(data);
    } catch (err) {
      console.error('Error fetching activity:', err);
      alert('Failed to fetch vendor activity');
      setActivityModalOpen(false);
    } finally {
      setLoadingActivity(false);
    }
  };

  const handleViewSystemLog = async (vendor) => {
    setLoadingSystemLog(true);
    setSystemLogData(null);
    setSystemLogVendorName(vendor.company || vendor.name);
    setSystemLogModalOpen(true);
    try {
      const token = sessionStorage.getItem('adminToken');
      const { data } = await axios.get(`${process.env.NEXT_PUBLIC_API_BASE_URL}/admin/vendors/${vendor._id}/activity`, {
        headers: { Authorization: `Bearer ${token}` }
      });
      setSystemLogData(data);
    } catch (err) {
      console.error('Error fetching system log:', err);
      alert('Failed to fetch system log');
      setSystemLogModalOpen(false);
    } finally {
      setLoadingSystemLog(false);
    }
  };

  const handleUnacceptEnquiry = async (vendorId, enquiryId) => {
    if (!window.confirm("Are you sure you want to revert this acceptance? The enquiry will be set back to Pending for this vendor.")) return;
    try {
      const token = sessionStorage.getItem('adminToken');
      await axios.put(`${process.env.NEXT_PUBLIC_API_BASE_URL}/admin/vendor-history/${vendorId}/unaccept/${enquiryId}`, {}, {
        headers: { Authorization: `Bearer ${token}` }
      });
      // Refresh the modal data
      handleViewActivity(vendorId);
    } catch (err) {
      console.error('Error unaccepting enquiry:', err);
      alert(err.response?.data?.message || 'Failed to revert acceptance');
    }
  };

  const handleAssignPlan = async (vendorId, planId) => {
    try {
      setUpdatingPlanId(vendorId);
      const token = sessionStorage.getItem('adminToken');
      const config = { headers: { Authorization: `Bearer ${token}` } };
      const { data } = await axios.put(`${process.env.NEXT_PUBLIC_API_BASE_URL}/admin/vendors/${vendorId}/plan`, { planId }, config);

      alert('Plan updated successfully!');

      // Update local state
      setVendors(prev => prev.map(v => v._id === vendorId ? { ...v, activePlan: data.vendor.activePlan, planStartDate: data.vendor.planStartDate, planEndDate: data.vendor.planEndDate, topupEnquiryLimit: data.vendor.topupEnquiryLimit } : v));
    } catch (err) {
      console.error('Update plan failed:', err);
      alert(err.response?.data?.message || 'Failed to update plan');
    } finally {
      setUpdatingPlanId(null);
    }
  };

  const handleRefresh = () => {
    setPage(1);
    setVendors([]);
    fetchVendors(1, true);
  };

  const handleLoadMore = useCallback(() => {
    setPage(prev => prev + 1);
  }, []);

  const lastVendorElementRef = useInfiniteScroll(handleLoadMore, hasMore, loadingMore || loading);

  // Impersonate / Login as Vendor
  const handleLoginAsVendor = async (vendorId) => {
    try {
      const token = sessionStorage.getItem('adminToken');
      const config = {
        headers: {
          Authorization: `Bearer ${token}`
        }
      };
      const { data } = await axios.get(`${process.env.NEXT_PUBLIC_API_BASE_URL}/admin/impersonate/${vendorId}`, config);

      // Save vendor's token into userToken
      localStorage.setItem('userToken', data.token);
      // Open vendor dashboard in the same tab
      window.location.href = '/vendor/dashboard';
    } catch (err) {
      console.error('Impersonation failed:', err);
      alert(err.response?.data?.message || 'Failed to login as vendor');
    }
  };

  // Set Verification status (Approved / Pending / Declined)
  const handleSetStatus = async (vendorId, status) => {
    // Optimistic Update
    const previousVendors = [...vendors];
    setVendors(prev => prev.map(v => v._id === vendorId ? {
      ...v,
      isVerified: status === 'Approved',
      verificationStatus: status
    } : v));

    try {
      const token = sessionStorage.getItem('adminToken');
      const config = {
        headers: {
          Authorization: `Bearer ${token}`
        }
      };
      await axios.put(`${process.env.NEXT_PUBLIC_API_BASE_URL}/admin/vendors/${vendorId}/verify`, { status }, config);
    } catch (err) {
      console.error('Update status failed:', err);
      // Revert Optimistic Update on failure
      setVendors(previousVendors);
      alert('Failed to update status');
    }
  };

  const handleSetPreApprovedLimit = async (vendorId, currentAmount) => {
    const amountStr = window.prompt("Enter the pre-approved wallet limit for this vendor (₹):", currentAmount || "0");
    if (amountStr === null) return; // User cancelled
    const preApprovedAmount = Number(amountStr) || 0;

    // Optimistic Update
    const previousVendors = [...vendors];
    setVendors(prev => prev.map(v => v._id === vendorId ? { ...v, preApprovedAmount } : v));

    try {
      const token = sessionStorage.getItem('adminToken');
      const config = { headers: { Authorization: `Bearer ${token}` } };
      await axios.put(`${process.env.NEXT_PUBLIC_API_BASE_URL}/admin/vendors/${vendorId}/pre-approve-wallet`, { amount: preApprovedAmount }, config);
    } catch (err) {
      console.error('Update limit failed:', err);
      setVendors(previousVendors);
      alert(err.response?.data?.message || 'Failed to update pre-approved limit');
    }
  };

  const handleAssignRM = async (vendorId, rmId) => {
    try {
      setAssigningRmId(vendorId);
      const token = sessionStorage.getItem('adminToken');
      const config = { headers: { Authorization: `Bearer ${token}` } };
      await axios.put(`${process.env.NEXT_PUBLIC_API_BASE_URL}/rm/assign`, { vendorId, rmId }, config);

      // Update local state
      setVendors(prev => prev.map(v => v._id === vendorId ? { ...v, assignedRM: rmId ? { _id: rmId } : null } : v));
    } catch (err) {
      console.error('Assign RM failed:', err);
      alert('Failed to assign RM');
    } finally {
      setAssigningRmId(null);
    }
  };

  // Handle Document Upload on behalf of the Vendor
  const handleDocumentUpload = async (e, vendorId, docType) => {
    const file = e.target.files[0];
    if (!file) return;

    const formData = new FormData();
    formData.append('file', file);

    try {
      setUploadingVendorId(vendorId);
      const token = sessionStorage.getItem('adminToken');

      // 1. Upload the file
      const uploadRes = await axios.post(`${process.env.NEXT_PUBLIC_API_BASE_URL}/auth/upload`, formData, {
        headers: {
          'Content-Type': 'multipart/form-data',
          Authorization: `Bearer ${token}`
        }
      });

      const uploadedUrl = uploadRes.data.url;

      // 2. Associate the document with the vendor profile in backend
      const impersonateRes = await axios.get(`${process.env.NEXT_PUBLIC_API_BASE_URL}/admin/impersonate/${vendorId}`, {
        headers: { Authorization: `Bearer ${token}` }
      });
      const vendorToken = impersonateRes.data.token;

      const payload = {};
      if (docType === 'certificate') payload.uploadedCertificate = uploadedUrl;
      else if (docType === 'invoice') payload.uploadedInvoice = uploadedUrl;
      else if (docType === 'document') payload.uploadedDocument = uploadedUrl;

      await axios.put(`${process.env.NEXT_PUBLIC_API_BASE_URL}/auth/profile`, payload, {
        headers: { Authorization: `Bearer ${vendorToken}` }
      });

      // Update local state
      setVendors(prev => prev.map(v => v._id === vendorId ? { ...v, ...payload } : v));
      alert(`${docType === 'certificate' ? 'Certificate' : 'Invoice'} uploaded successfully!`);
    } catch (err) {
      console.error(`${docType} upload failed:`, err);
      alert(`Failed to upload ${docType}`);
    } finally {
      setUploadingVendorId(null);
    }
  };

  const handleDocumentDelete = async (vendorId, docType) => {
    if (!window.confirm(`Are you sure you want to delete this ${docType}?`)) return;
    try {
      setUploadingVendorId(vendorId);
      const token = sessionStorage.getItem('adminToken');

      const impersonateRes = await axios.get(`${process.env.NEXT_PUBLIC_API_BASE_URL}/admin/impersonate/${vendorId}`, {
        headers: { Authorization: `Bearer ${token}` }
      });
      const vendorToken = impersonateRes.data.token;

      const payload = { deleteDocumentFlag: true };
      if (docType === 'certificate') payload.uploadedCertificate = '';
      else if (docType === 'invoice') payload.uploadedInvoice = '';
      else if (docType === 'document') payload.uploadedDocument = '';

      await axios.put(`${process.env.NEXT_PUBLIC_API_BASE_URL}/auth/profile`, payload, {
        headers: { Authorization: `Bearer ${vendorToken}` }
      });

      setVendors(prev => prev.map(v => v._id === vendorId ? { ...v, ...payload } : v));
      alert(`${docType} deleted successfully!`);
    } catch (err) {
      console.error(`${docType} delete failed:`, err);
      alert(`Failed to delete ${docType}`);
    } finally {
      setUploadingVendorId(null);
    }
  };

  const handleAddVendor = async (e) => {
    e.preventDefault();
    try {
      setAddingVendor(true);
      const token = sessionStorage.getItem('adminToken');
      await axios.post(`${process.env.NEXT_PUBLIC_API_BASE_URL}/admin/users`, {
        ...addFormData,
        role: 'vendor'
      }, {
        headers: { Authorization: `Bearer ${token}` }
      });
      alert('Vendor created successfully!');
      setShowAddModal(false);
      setAddFormData({ name: '', email: '', password: '', phone: '', company: '', country: '', state: '', city: '' });
      handleRefresh();
    } catch (err) {
      console.error('Add vendor failed:', err);
      alert(err.response?.data?.message || 'Failed to add vendor');
    } finally {
      setAddingVendor(false);
    }
  };

  const handleVerifyDocumentsSubmit = async (e, isBranchOf = null) => {
    if (e) e.preventDefault();
    try {
      setVerifyingVendor(true);
      const token = sessionStorage.getItem('adminToken');

      let payload = { ...verifyFormData };

      if (isBranchOf) {
        payload = {
          pan: branchFormData.pan, // The branch PAN (editable, defaults to duplicate's PAN)
          gst: branchFormData.gst, // The NEW unique branch GST
          branchAddress: branchFormData.address, // The NEW branch address (optional)
          isBranchOf: isBranchOf
        };
      }

      const { data } = await axios.post(
        `${process.env.NEXT_PUBLIC_API_BASE_URL}/admin/vendors/${verifyVendorId}/verify-documents`,
        payload,
        { headers: { Authorization: `Bearer ${token}` } }
      );

      // Update local state
      setVendors(prev => prev.map(v => v._id === verifyVendorId ? data.vendor : v));

      alert('Documents verified successfully!');
      setShowVerifyModal(false);
      setShowDuplicateModal(false);
      setShowBranchForm(false);
      setVerifyFormData({ gst: '', pan: '' });
      setBranchFormData({ gst: '', address: '' });
      setVerifyVendorId(null);
      setDuplicateVendorInfo(null);
    } catch (err) {
      console.error('Verify documents failed:', err);
      if (err.response?.status === 409 && err.response?.data?.duplicateVendor) {
        // Trigger duplicate confirmation modal
        setDuplicateVendorInfo(err.response.data.duplicateVendor);
        setShowDuplicateModal(true);
        setShowBranchForm(false);
        setBranchFormData({
          gst: '',
          pan: err.response.data.duplicateVendor?.pan || '',
          address: ''
        });
      } else {
        alert(err.response?.data?.message || 'Failed to verify documents');
      }
    } finally {
      setVerifyingVendor(false);
    }
  };

  const openVerifyModal = (vendor) => {
    setVerifyVendorId(vendor._id);
    setVerifyFormData({
      gst: vendor.gst || '',
      pan: vendor.pan || ''
    });
    setShowVerifyModal(true);
  };

  const handleEditClick = (vendor) => {
    setEditVendorId(vendor._id);
    setEditFormData({
      company: vendor.company || '',
      email: vendor.email || '',
      phone: vendor.phone || '',
      country: vendor.country || getCountryFromPhone(vendor.phone) || '',
      services: vendor.services || [],
      vendorTypes: vendor.vendorTypes || [],
      createdAt: formatDateTimeLocal(vendor.createdAt),
      approvedAt: formatDateTimeLocal(vendor.approvedAt)
    });
    setShowEditModal(true);
  };

  const handleEditVendor = async (e) => {
    e.preventDefault();
    setEditingVendor(true);
    try {
      const token = sessionStorage.getItem('adminToken');
      const payload = {
        ...editFormData,
        createdAt: editFormData.createdAt ? new Date(editFormData.createdAt).toISOString() : '',
        approvedAt: editFormData.approvedAt ? new Date(editFormData.approvedAt).toISOString() : '',
      };
      await axios.put(
        `${process.env.NEXT_PUBLIC_API_BASE_URL}/admin/vendors/${editVendorId}`,
        payload,
        { headers: { Authorization: `Bearer ${token}` } }
      );
      setShowEditModal(false);
      fetchVendors(page, true);
      alert('Vendor details updated successfully');
    } catch (err) {
      console.error('Error updating vendor:', err);
      alert(err.response?.data?.message || 'Failed to update vendor');
    } finally {
      setEditingVendor(false);
    }
  };

  const handleOpenWalletModal = async (vendor) => {
    setWalletVendor(vendor);
    setWalletBalance(vendor.walletBalance || 0);
    setWalletTransactions([]);
    setWalletAction('Credit');
    setWalletAmount('');
    setWalletReason('');
    setWalletError('');
    setWalletSuccess('');
    setShowWalletModal(true);
    setLoadingWallet(true);

    try {
      const token = sessionStorage.getItem('adminToken');
      const { data } = await axios.get(`${process.env.NEXT_PUBLIC_API_BASE_URL}/admin/user/${vendor._id}/wallet`, {
        headers: { Authorization: `Bearer ${token}` }
      });
      if (data) {
        setWalletBalance(data.balance ?? (vendor.walletBalance || 0));
        setWalletTransactions(data.transactions || []);
      }
    } catch (err) {
      console.error('Failed to load wallet details:', err);
    } finally {
      setLoadingWallet(false);
    }
  };

  const handleWalletSubmit = async (e) => {
    e.preventDefault();
    const parsedAmt = parseFloat(walletAmount);
    if (isNaN(parsedAmt) || parsedAmt <= 0) {
      setWalletError('Please enter a valid amount greater than 0');
      return;
    }
    if (!walletReason.trim()) {
      setWalletError('Reason / Description is required for wallet adjustment');
      return;
    }

    try {
      setSubmittingWallet(true);
      setWalletError('');
      setWalletSuccess('');
      const token = sessionStorage.getItem('adminToken');
      const { data } = await axios.post(
        `${process.env.NEXT_PUBLIC_API_BASE_URL}/admin/user/${walletVendor._id}/wallet`,
        {
          amount: parsedAmt,
          action: walletAction,
          description: walletReason.trim()
        },
        { headers: { Authorization: `Bearer ${token}` } }
      );

      setWalletSuccess(data.message || `Wallet ${walletAction === 'Credit' ? 'credited' : 'debited'} successfully!`);
      setWalletBalance(data.balance);
      if (data.transaction) {
        setWalletTransactions(prev => [data.transaction, ...prev]);
      }

      // Update in vendor list state
      setVendors(prev => prev.map(v => v._id === walletVendor._id ? { ...v, walletBalance: data.balance } : v));

      setWalletAmount('');
      setWalletReason('');
    } catch (err) {
      console.error('Wallet update failed:', err);
      setWalletError(err.response?.data?.message || 'Failed to update wallet balance');
    } finally {
      setSubmittingWallet(false);
    }
  };

  const handleUpdateLimit = async (vendorId, limit) => {
    // Optimistic UI Update for instant feedback
    setVendors(prev => prev.map(v => v._id === vendorId ? { ...v, customEnquiryLimit: Number(limit) } : v));
    setUpdatingLimitId(vendorId);

    try {
      const token = sessionStorage.getItem('adminToken');
      const config = { headers: { Authorization: `Bearer ${token}` } };
      await axios.put(`${process.env.NEXT_PUBLIC_API_BASE_URL}/admin/vendors/${vendorId}/enquiry-limit`, { limit }, config);
    } catch (err) {
      console.error('Update limit failed:', err);
      // Refresh to revert optimistic update on failure
      fetchVendors(page, true);
      alert('Failed to update limit. Please try again.');
    } finally {
      setUpdatingLimitId(null);
    }
  };

  const handleDownloadExcel = async () => {
    try {
      setDownloadingExcel(true);
      const token = sessionStorage.getItem('adminToken');
      // Fetch all vendors matching current filters by setting a high limit
      const { data } = await axios.get(`${process.env.NEXT_PUBLIC_API_BASE_URL}/admin/vendors?page=1&limit=100000&search=${debouncedSearchQuery}&status=${statusFilter}&service=${serviceFilter.join(',')}`, {
        headers: { Authorization: `Bearer ${token}` }
      });

      const allVendors = data.data || [];
      if (allVendors.length === 0) {
        alert("No data available to download.");
        return;
      }

      // Format data for Excel
      const excelData = allVendors.map(v => ({
        "First Name": v.firstName || v.name?.split(' ')[0] || 'N/A',
        "Last Name": v.lastName || v.name?.split(' ').slice(1).join(' ') || 'N/A',
        "Email": v.email || 'N/A',
        "Organization": v.company || 'N/A',
        "Country": v.country || getCountryFromPhone(v.phone) || '',
        "Mobile": v.phone || 'N/A',
        "Services": v.services && v.services.length > 0 ? v.services.join(', ') : 'None',
        "Status": v.verificationStatus || 'Pending',
        "Created At": new Date(v.createdAt).toLocaleDateString(),
        "Plan": isPlanActive(v) ? (v.activePlan?.name || 'Basic') : 'Free Plan',
        "Plan Start Date": isAnyActivePaidPlan(v) && v.planStartDate ? formatPlanDate(v.planStartDate) : 'N/A',
        "Plan End Date": isAnyActivePaidPlan(v) && v.planEndDate ? formatPlanDate(v.planEndDate) : 'N/A',
        "Enquiry Limit": (isPlanActive(v) ? (v.activePlan?.inquiryLimit || 5) : 5) + (v.topupEnquiryLimit || 0),
        "Last Login": v.lastActive ? new Date(v.lastActive).toLocaleString('en-IN', { timeZone: 'Asia/Kolkata' }) : 'N/A',
        "Login Source": v.lastLoginSource === 'app' ? 'App' : (v.lastLoginSource === 'web' ? 'Web' : 'N/A'),
        "Assigned RM": v.assignedRM?.name || rms.find(rm => rm._id === (typeof v.assignedRM === 'object' ? v.assignedRM?._id : v.assignedRM))?.name || 'Not Assigned'
      }));

      const worksheet = XLSX.utils.json_to_sheet(excelData);
      const workbook = XLSX.utils.book_new();
      XLSX.utils.book_append_sheet(workbook, worksheet, "Vendors");
      XLSX.writeFile(workbook, `Vendors_${new Date().toISOString().split('T')[0]}.xlsx`);

    } catch (error) {
      console.error("Error downloading excel", error);
      alert("Failed to download excel.");
    } finally {
      setDownloadingExcel(false);
    }
  };

  const handleFileUpload = (e) => {
    const file = e.target.files[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = (evt) => {
      try {
        const bstr = evt.target.result;
        const workbook = XLSX.read(bstr, { type: 'binary' });
        const sheetName = workbook.SheetNames[0];
        const worksheet = workbook.Sheets[sheetName];
        const data = XLSX.utils.sheet_to_json(worksheet, { defval: "" }); // defval to ensure all keys exist
        if (data.length === 0) {
          alert("The Excel file is empty.");
          return;
        }

        // Extract headers from the first row or from the sheet itself
        // Because of defval: "", Object.keys(data[0]) is reliable
        const headers = Object.keys(data[0]);
        
        setBulkHeaders(headers);
        setBulkRawData(data);

        // Auto-detect columns
        const autoEmail = headers.find(h => h.toLowerCase().includes('email')) || '';
        const autoAmount = headers.find(h => h.toLowerCase().includes('amount') || h.toLowerCase().includes('limit')) || '';
        
        setSelectedEmailColumn(autoEmail);
        setSelectedAmountColumn(autoAmount);
        
        setIsColumnMappingModalOpen(true);
      } catch (err) {
        console.error("Excel parse error:", err);
        alert("Failed to read the Excel file.");
      }
    };
    reader.readAsBinaryString(file);
    e.target.value = null; // reset input
  };

  const handleColumnMappingSubmit = () => {
    if (!selectedEmailColumn) {
      alert("Please select the Email column to proceed.");
      return;
    }

    const extracted = bulkRawData.map(row => {
      const email = row[selectedEmailColumn];
      const amountRaw = selectedAmountColumn ? row[selectedAmountColumn] : null;
      // Clean amount: remove commas, currency symbols, etc.
      let amount = null;
      if (amountRaw !== null && amountRaw !== "") {
          const cleanAmount = String(amountRaw).replace(/[^0-9.]/g, '');
          amount = cleanAmount ? Number(cleanAmount) : null;
      }
      return { email, amount };
    }).filter(item => item.email && String(item.email).trim() !== "");

    if (extracted.length === 0) {
      alert("No valid emails found in the selected column.");
      return;
    }

    setBulkVendorsData(extracted);
    setIsColumnMappingModalOpen(false);
    setIsBulkModalOpen(true);
  };

  const handleBulkSubmit = async () => {
    try {
      setBulkUploading(true);
      const token = sessionStorage.getItem('adminToken');
      const config = { headers: { Authorization: `Bearer ${token}` } };
      
      const payload = {
        limitType: bulkLimitType,
        vendors: bulkVendorsData.map(v => ({
          email: v.email,
          amount: v.amount !== null ? v.amount : 500000
        }))
      };

      const { data } = await axios.post(`${process.env.NEXT_PUBLIC_API_BASE_URL}/admin/vendors/bulk-verify`, payload, config);
      alert(data.message || "Bulk verification successful");
      setIsBulkModalOpen(false);
      handleRefresh(); // Refresh table
    } catch (error) {
      console.error("Bulk upload error:", error);
      alert(error.response?.data?.message || "Failed to bulk verify vendors");
    } finally {
      setBulkUploading(false);
    }
  };

  const filteredVendors = vendors;

  return (
    <div className="space-y-6">
      {/* Header Panel */}
      <div className="flex flex-col gap-5">
        {/* Top Row: Title & Action Buttons */}
        <div className="flex flex-col xl:flex-row justify-between items-start xl:items-center gap-4">
          <div>
            <h1 className="text-2xl font-black text-[#0B1E43] tracking-tight">Vendor Management</h1>
            <p className="text-slate-400 text-xs font-bold uppercase tracking-wider mt-0.5 max-w-xl leading-relaxed">
              Manage transport partners, view certificates, verify status, and login to dashboards
            </p>
          </div>
          
          <div className="flex flex-wrap items-center gap-3 shrink-0">
            <input 
              type="file" 
              ref={fileInputRef} 
              onChange={handleFileUpload} 
              accept=".xlsx, .xls, .csv" 
              className="hidden" 
            />
            <button
              onClick={() => fileInputRef.current.click()}
              className="px-4 py-2.5 bg-blue-100 hover:bg-blue-200 text-blue-700 rounded-xl transition-all shadow-sm font-bold flex items-center gap-2 text-xs"
            >
              <Upload size={16} />
              Upload Excel
            </button>
  
            <button
              onClick={handleDownloadExcel}
              disabled={downloadingExcel}
              className="px-4 py-2.5 bg-green-600 hover:bg-green-700 disabled:bg-green-400 text-white rounded-xl transition-all shadow-sm font-bold flex items-center gap-2 text-xs"
            >
              {downloadingExcel ? <Loader2 size={16} className="animate-spin" /> : <Download size={16} />}
              Download Excel
            </button>
  
            <button
              onClick={() => setShowAddModal(true)}
              className="px-4 py-2.5 bg-[#0066FF] hover:bg-blue-600 text-white rounded-xl transition-all shadow-sm font-bold flex items-center gap-2 text-xs"
            >
              <Plus size={16} /> Add Vendor
            </button>
          </div>
        </div>

        {/* Bottom Row: Filters Bar */}
        <div className="flex flex-wrap items-center gap-3 bg-white p-3 rounded-2xl border border-slate-200/80 shadow-[0_8px_30px_rgba(11,30,67,0.02)]">
          {/* Search Bar */}
          <div className="relative flex-1 min-w-[200px]">
            <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400 w-4 h-4" />
            <input
              type="text"
              placeholder="Search vendor..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full bg-slate-50 border border-slate-200/80 rounded-xl pl-10 pr-4 py-2 text-xs text-slate-700 font-bold focus:outline-none focus:bg-white focus:border-[#0066FF] focus:ring-1 focus:ring-[#0066FF] transition-all placeholder:text-slate-400"
            />
          </div>

          {/* Status Filter Dropdown */}
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="bg-slate-50 hover:bg-slate-100 focus:bg-white border border-slate-200/80 rounded-xl px-4 py-2 text-xs text-slate-700 font-bold focus:outline-none focus:border-[#0066FF] focus:ring-1 focus:ring-[#0066FF] transition-all cursor-pointer min-w-[140px]"
          >
            <option value="All Status">All Status</option>
            <option value="Approved">Approved</option>
            <option value="Pre Approved">Pre Approved</option>
            <option value="Pre-Approved Wallet">Pre-Approved Wallet</option>
            <option value="Declined">Declined</option>
            <option value="Pending">Pending</option>
            <option value="Login">Login</option>
            <option value="Premium Vendors">Premium Vendors</option>
            <option value="Paid Vendors">Paid Vendors</option>
          </select>

          {/* Service Filter Multi-Select */}
          <div className="relative min-w-[140px]">
            <button
              onClick={() => setShowServiceDropdown(!showServiceDropdown)}
              className="w-full bg-slate-50 hover:bg-slate-100 focus:bg-white border border-slate-200/80 rounded-xl px-4 py-2 text-xs text-slate-700 font-bold focus:outline-none focus:border-[#0066FF] focus:ring-1 focus:ring-[#0066FF] transition-all cursor-pointer flex items-center justify-between gap-2"
            >
              <span className="truncate">
                {serviceFilter.length === 0 ? 'All Services' : `${serviceFilter.length} Selected`}
              </span>
              <ChevronDown size={14} className={`transition-transform ${showServiceDropdown ? 'rotate-180' : ''}`} />
            </button>

            {showServiceDropdown && (
              <div className="absolute z-10 mt-2 w-48 bg-white border border-slate-200 rounded-xl shadow-lg p-2 max-h-60 overflow-y-auto left-0">
                {['Land', 'Only Land', 'Sea', 'Air', 'Warehouse', 'CHA'].map((s) => (
                  <label key={s} className="flex items-center gap-2 p-2 hover:bg-slate-50 rounded-lg cursor-pointer">
                    <input
                      type="checkbox"
                      checked={serviceFilter.includes(s)}
                      onChange={() => toggleService(s)}
                      className="rounded border-slate-300 text-[#0066FF] focus:ring-[#0066FF] cursor-pointer"
                    />
                    <span className="text-xs font-bold text-slate-700">{s === 'Land' ? 'Land / Transporter' : s === 'Only Land' ? 'Only Land (Exact Match)' : s === 'Sea' ? 'Sea / Forwarder' : s}</span>
                  </label>
                ))}
              </div>
            )}
          </div>

          <button
            onClick={handleRefresh}
            className="p-2 bg-slate-50 border border-slate-200/80 hover:bg-slate-100 text-slate-650 rounded-xl transition-all cursor-pointer"
            title="Refresh Vendors"
          >
            <RefreshCw size={16} className={loading ? "animate-spin text-[#0066FF]" : ""} />
          </button>
        </div>
      </div>

      {/* Main Table view */}
      {loading && page === 1 ? (
        <div className="flex items-center justify-center py-20">
          <div className="w-10 h-10 border-4 border-slate-200 border-t-[#0066FF] rounded-full animate-spin"></div>
        </div>
      ) : error ? (
        <div className="bg-red-50 border border-red-100 text-red-650 p-4 rounded-2xl text-xs font-bold">
          {error}
        </div>
      ) : filteredVendors.length === 0 ? (
        <div className="bg-white border border-slate-100 rounded-3xl p-12 text-center shadow-sm">
          <Truck className="w-12 h-12 text-slate-300 mx-auto mb-4" />
          <h3 className="text-sm font-black text-[#0B1E43] uppercase tracking-wider mb-1">No vendors found</h3>
          <p className="text-slate-400 text-xs">
            {searchQuery ? "No transport partners match your search filters." : "No registered transport partners available."}
          </p>
        </div>
      ) : (
        <div className="bg-white rounded-3xl border border-slate-100 overflow-hidden shadow-[0_12px_40px_rgba(11,30,67,0.02)]">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-slate-600">
              <thead className="bg-[#f8fafc] text-[#0B1E43] uppercase text-[10px] font-black tracking-widest border-b border-slate-100">
                <tr>
                  <th className="p-4 text-center">Dashboard</th>
                  <th className="p-4 text-center">Activity</th>
                  <th className="p-4 text-center">Audit Log</th>
                  <th className="p-4 text-center">Edit</th>
                  <th className="p-4 text-center">Credit</th>
                  <th className="p-4 text-center">Wallet</th>
                  <th className="p-4 text-center">Pre-Approved Wallet</th>
                  <th className="p-4">First Name</th>
                  <th className="p-4">Last Name</th>
                  <th className="p-4">Email</th>
                  <th className="p-4">Organization</th>
                  <th className="p-4">Country</th>
                  <th className="p-4">Mobile</th>
                  <th className="p-4">Created</th>
                  <th className="p-4">Current Plan</th>
                  <th className="p-4 text-center">Change Plan</th>
                  <th className="p-4">Enquiry Limit</th>
                  <th className="p-4">Carrier ID</th>
                  <th className="p-4">Last Login</th>
                  <th className="p-4">Document</th>
                  <th className="p-4 text-center">Status</th>
                  <th className="p-4 text-center">Assign RM</th>
                  <th className="p-4 text-center">Upload Docs</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-xs font-bold">
                {filteredVendors.map((vendor, index) => {
                  const firstName = vendor.firstName || vendor.name?.split(' ')[0] || 'N/A';
                  const lastName = vendor.lastName || vendor.name?.split(' ').slice(1).join(' ') || 'N/A';
                  const planActive = isPlanActive(vendor);
                  const isPaidPlan = isAnyActivePaidPlan(vendor);
                  const baseLimit = (planActive ? vendor.activePlan?.inquiryLimit : null) || 5;
                  const totalLimit = vendor.customEnquiryLimit || (baseLimit + (vendor.topupEnquiryLimit || 0));

                  return (
                    <tr
                      key={vendor._id}
                      ref={index === filteredVendors.length - 1 ? lastVendorElementRef : null}
                      className="hover:bg-slate-50/50 transition-colors group"
                    >
                      {/* Login Dashboard impersonation */}
                      <td className="p-4 text-center">
                        <button
                          onClick={() => handleLoginAsVendor(vendor._id)}
                          className="bg-[#0066FF] hover:bg-[#0052cc] text-white text-[10px] font-black px-3 py-1.5 rounded-lg flex items-center gap-1.5 mx-auto cursor-pointer shadow-sm shadow-[#0066FF]/10 uppercase tracking-wider"
                          title="Login directly as this vendor"
                        >
                          <LogIn size={12} />
                        </button>
                      </td>
                      <td className="p-4 text-center">
                        <button
                          onClick={() => handleViewActivity(vendor._id)}
                          className="bg-indigo-100 hover:bg-indigo-200 text-indigo-700 text-[10px] font-black p-1.5 rounded-lg flex items-center gap-1.5 mx-auto cursor-pointer transition-colors"
                          title="View Vendor Activity"
                        >
                          <Activity size={14} />
                        </button>
                      </td>
                      <td className="p-4 text-center">
                        <button
                          onClick={() => handleViewSystemLog(vendor)}
                          className="bg-purple-100 hover:bg-purple-200 text-purple-700 text-[10px] font-black p-1.5 rounded-lg flex items-center gap-1.5 mx-auto cursor-pointer transition-colors"
                          title="View Audit Log"
                        >
                          <svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
                          </svg>
                        </button>
                      </td>
                      <td className="p-4 text-center">
                        <button
                          onClick={() => handleEditClick(vendor)}
                          className="bg-green-100 hover:bg-green-200 text-green-700 text-[10px] font-black p-1.5 rounded-lg flex items-center gap-1.5 mx-auto cursor-pointer transition-colors"
                          title="Edit Vendor Details"
                        >
                          <Edit size={14} />
                        </button>
                      </td>
                      <td className="p-4 text-center">
                        <button
                          onClick={() => {
                            setCreditVendorId(vendor._id);
                            setCreditFormData({
                              takesCreditDays: vendor.takesCreditDays || 0,
                              givesCreditDays: vendor.givesCreditDays || 0
                            });
                            setShowCreditModal(true);
                          }}
                          className="bg-amber-100 hover:bg-amber-200 text-amber-700 text-[10px] font-black p-1.5 rounded-lg flex items-center gap-1.5 mx-auto cursor-pointer transition-colors"
                          title="Manage Vendor Credit"
                        >
                          <svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M12 8c-1.657 0-3 .895-3 2s1.343 2 3 2 3 .895 3 2-1.343 2-3 2m0-8c1.11 0 2.08.402 2.599 1M12 8V7m0 1v8m0 0v1m0-1c-1.11 0-2.08-.402-2.599-1M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
                          </svg>
                        </button>
                      </td>
                      <td className="p-4 text-center">
                        <button
                          onClick={() => handleOpenWalletModal(vendor)}
                          className="bg-emerald-50 hover:bg-emerald-100 text-emerald-700 text-[10px] font-black px-2.5 py-1.5 rounded-lg flex items-center gap-1.5 mx-auto cursor-pointer transition-all shadow-sm border border-emerald-200/80 whitespace-nowrap hover:scale-105"
                          title="Manage Vendor Wallet (Add / Deduct Funds with Reason)"
                        >
                          <Wallet size={13} className="text-emerald-600" />
                          <span>₹{(vendor.walletBalance || 0).toLocaleString('en-IN')}</span>
                        </button>
                      </td>
                      <td className="p-4 text-center">
                        {vendor.verificationStatus === 'Approved' ? (
                          <button
                            onClick={() => handleSetPreApprovedLimit(vendor._id, vendor.preApprovedAmount)}
                            className="bg-blue-50 hover:bg-blue-100 text-blue-700 text-[10px] font-black px-2.5 py-1.5 rounded-lg flex items-center gap-1.5 mx-auto cursor-pointer transition-all border border-blue-200 whitespace-nowrap"
                            title="Set Pre-Approved Wallet Limit"
                          >
                            {vendor.preApprovedAmount > 0 ? `₹${vendor.preApprovedAmount.toLocaleString('en-IN')}` : 'Set Limit'}
                          </button>
                        ) : (
                          <span className="text-[10px] text-slate-400 font-bold whitespace-nowrap">Approve First</span>
                        )}
                      </td>
                      <td className="p-4 text-slate-800">{firstName}</td>
                      <td className="p-4 text-slate-800">{lastName}</td>
                      <td className="p-4 text-slate-500 font-medium">{vendor.email}</td>
                      <td className="p-4 text-[#0B1E43] font-black">
                        <div className="flex items-center gap-1.5">
                          <Building size={14} className="text-slate-400 shrink-0" />
                          <span>{vendor.company || 'Not Specified'}</span>
                        </div>
                      </td>
                      <td className="p-4 text-slate-700">{vendor.country || getCountryFromPhone(vendor.phone) || ''}</td>
                      <td className="p-4 text-slate-700">{vendor.phone || 'N/A'}</td>
                      <td className="p-4 text-slate-450 font-medium">
                        {vendor.createdAt ? new Date(vendor.createdAt).toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' }) : 'N/A'}
                      </td>
                      {/* New Columns */}
                      <td className="p-4 text-slate-700 whitespace-nowrap">
                        {planActive && vendor.activePlan?.name ? (
                          <div className="space-y-1">
                            <span className={`inline-block px-2 py-0.5 rounded text-[10px] font-black uppercase tracking-wider ${
                              isPaidPlan ? 'bg-purple-100 text-purple-700' : 'bg-slate-100 text-slate-600'
                            }`}>
                              {vendor.activePlan.name}
                            </span>
                            {isPaidPlan && (
                              <div className="text-[10px] leading-tight text-slate-500 font-bold space-y-0.5">
                                <div>
                                  <span className="text-slate-400">Start:</span>{' '}
                                  <span className="text-slate-700">{vendor.planStartDate ? formatPlanDate(vendor.planStartDate) : 'N/A'}</span>
                                </div>
                                <div>
                                  <span className="text-slate-400">End:</span>{' '}
                                  <span className="text-emerald-700">{vendor.planEndDate ? formatPlanDate(vendor.planEndDate) : 'N/A'}</span>
                                </div>
                              </div>
                            )}
                          </div>
                        ) : (
                          <span className="bg-slate-100 text-slate-500 px-2 py-0.5 rounded text-[10px] font-bold uppercase tracking-wider">
                            Free Plan
                          </span>
                        )}
                      </td>
                      <td className="p-4 text-center">
                        <select
                          disabled={updatingPlanId === vendor._id}
                          value={planActive ? (vendor.activePlan?._id || '') : ''}
                          onChange={(e) => handleAssignPlan(vendor._id, e.target.value)}
                          className="bg-white border border-slate-200/80 rounded-xl px-2 py-1.5 text-[10px] text-slate-700 font-bold focus:outline-none focus:border-[#0066FF] focus:ring-1 focus:ring-[#0066FF] transition-all cursor-pointer shadow-sm w-32"
                        >
                          <option value="">Free Plan</option>
                          {plans.map(plan => (
                            <option key={plan._id} value={plan._id}>{plan.name}</option>
                          ))}
                        </select>
                      </td>
                      <td className="p-4">
                        <div className="flex items-center gap-2">
                          <input
                            type="number"
                            defaultValue={totalLimit}
                            disabled={updatingLimitId === vendor._id}
                            className={`w-16 bg-white border border-slate-200 rounded p-1 text-[10px] text-center font-bold focus:outline-none focus:border-[#0066FF] ${updatingLimitId === vendor._id ? 'opacity-50 cursor-wait' : ''}`}
                            onBlur={(e) => {
                              const newVal = parseInt(e.target.value);
                              if (newVal !== totalLimit && !isNaN(newVal)) {
                                handleUpdateLimit(vendor._id, newVal);
                              }
                            }}
                            onKeyDown={(e) => {
                              if (e.key === 'Enter') {
                                e.target.blur();
                              }
                            }}
                          />
                        </div>
                      </td>
                      <td className="p-4 font-mono text-[10px] text-slate-500">{vendor._id.slice(-8).toUpperCase()}</td>
                      <td className="p-4 text-slate-450 font-medium">
                        <div className="flex flex-col gap-1">
                          <span>{vendor.lastActive ? new Date(vendor.lastActive).toLocaleDateString('en-GB', { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit', hour12: true }) : 'N/A'}</span>
                          {vendor.lastLoginSource && (
                            <span className={`w-fit px-1.5 py-0.5 rounded text-[9px] font-bold uppercase tracking-widest ${vendor.lastLoginSource === 'app' ? 'bg-purple-100 text-purple-600' : 'bg-blue-100 text-blue-600'}`}>
                              {vendor.lastLoginSource === 'app' ? '📱 App' : '🌐 Web'}
                            </span>
                          )}
                        </div>
                      </td>
                      {/* Document Viewer */}
                      <td className="p-4 text-center">
                        <div className="flex flex-col items-center gap-3">
                          {vendor.uploadedDocument ? (
                            <a
                              href={vendor.uploadedDocument}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="text-[10px] font-black uppercase text-[#0066FF] hover:underline flex items-center gap-1"
                            >
                              View Doc <ExternalLink size={12} />
                            </a>
                          ) : (
                            <span className="text-xs text-slate-400 font-medium italic">No Document</span>
                          )}
                        </div>
                        <button
                          onClick={() => openVerifyModal(vendor)}
                          className="mt-2 px-2.5 py-1 w-full rounded-lg text-[9px] font-black uppercase tracking-wider cursor-pointer border border-blue-200 bg-blue-50 text-blue-700 hover:bg-blue-100 transition-all"
                        >
                          Verify Doc
                        </button>
                      </td>
                      {/* Verification Status controls (3 buttons) */}
                      <td className="p-4 text-center">
                        <div className="flex flex-col gap-1 w-fit mx-auto">
                          <button
                            onClick={() => handleSetStatus(vendor._id, 'Approved')}
                            className={`px-2.5 py-1 rounded-lg text-[9px] font-black uppercase tracking-wider cursor-pointer border transition-all ${(vendor.verificationStatus === 'Approved' || (vendor.isVerified && !vendor.verificationStatus))
                              ? 'bg-green-500 text-white border-green-500 shadow-sm shadow-green-500/10'
                              : 'bg-green-50 text-green-650 border-green-100 hover:bg-green-100/50'
                              }`}
                          >
                            Approve
                          </button>
                          <button
                            onClick={() => handleSetStatus(vendor._id, 'Pending')}
                            className={`px-2.5 py-1 rounded-lg text-[9px] font-black uppercase tracking-wider cursor-pointer border transition-all ${(vendor.verificationStatus === 'Pending' || (!vendor.isVerified && !vendor.verificationStatus))
                              ? 'bg-amber-500 text-white border-amber-500 shadow-sm shadow-amber-500/10'
                              : 'bg-amber-50 text-amber-600 border-amber-100 hover:bg-amber-100/50'
                              }`}
                          >
                            Pending
                          </button>
                          <button
                            onClick={() => handleSetStatus(vendor._id, 'Pre Approved')}
                            className={`px-2.5 py-1 rounded-lg text-[9px] font-black uppercase tracking-wider cursor-pointer border transition-all ${(vendor.verificationStatus === 'Pre Approved')
                              ? 'bg-purple-500 text-white border-purple-500 shadow-sm shadow-purple-500/10'
                              : 'bg-purple-50 text-purple-600 border-purple-100 hover:bg-purple-100/50'
                              }`}
                          >
                            Pre Approve
                          </button>
                          <button
                            onClick={() => handleSetStatus(vendor._id, 'Declined')}
                            className={`px-2.5 py-1 rounded-lg text-[9px] font-black uppercase tracking-wider cursor-pointer border transition-all ${vendor.verificationStatus === 'Declined'
                              ? 'bg-red-500 text-white border-red-500 shadow-sm shadow-red-500/10'
                              : 'bg-red-50 text-red-650 border-red-100 hover:bg-red-100/50'
                              }`}
                          >
                            Decline
                          </button>
                        </div>
                      </td>
                      {/* Assign RM column */}
                      <td className="p-4 text-center">
                        <select
                          disabled={assigningRmId === vendor._id}
                          value={vendor.assignedRM?._id || vendor.assignedRM || ''}
                          onChange={(e) => handleAssignRM(vendor._id, e.target.value)}
                          className="bg-white border border-slate-200/80 rounded-xl px-2 py-1.5 text-[10px] text-slate-700 font-bold focus:outline-none focus:border-[#0066FF] focus:ring-1 focus:ring-[#0066FF] transition-all cursor-pointer shadow-sm w-24"
                        >
                          <option value="">No RM</option>
                          {rms.map(rm => (
                            <option key={rm._id} value={rm._id}>{rm.name}</option>
                          ))}
                        </select>
                      </td>
                      {/* Upload Docs column */}
                      <td className="p-4 text-center">
                        <div className="flex flex-col gap-2 items-center">
                          <div className="flex items-center gap-2">
                            <label className="cursor-pointer bg-blue-50 hover:bg-blue-100 text-blue-600 border border-blue-200/80 text-[10px] font-black px-2 py-1 rounded-lg inline-flex items-center gap-1.5 shadow-sm transition-all whitespace-nowrap">
                              <Upload size={10} />
                              {uploadingVendorId === vendor._id ? 'Uploading...' : 'Upload Doc'}
                              <input
                                type="file"
                                className="hidden"
                                accept=".pdf,image/jpeg,image/png,image/webp,image/avif"
                                onChange={(e) => handleDocumentUpload(e, vendor._id, 'document')}
                                disabled={uploadingVendorId === vendor._id}
                              />
                            </label>
                            {vendor.uploadedDocument && (
                              <div className="flex items-center gap-1">
                                <button onClick={() => handleDocumentDelete(vendor._id, 'document')} className="text-red-500 hover:text-red-700 ml-1">
                                  <X size={10} />
                                </button>
                              </div>
                            )}
                          </div>
                          <div className="flex items-center gap-2">
                            <label className="cursor-pointer bg-slate-50 hover:bg-slate-100 text-slate-600 border border-slate-200/80 text-[10px] font-black px-2 py-1 rounded-lg inline-flex items-center gap-1.5 shadow-sm transition-all whitespace-nowrap">
                              <Upload size={10} />
                              {uploadingVendorId === vendor._id ? 'Uploading...' : 'Upload Cert'}
                              <input
                                type="file"
                                className="hidden"
                                accept=".pdf,image/jpeg,image/png,image/webp,image/avif"
                                onChange={(e) => handleDocumentUpload(e, vendor._id, 'certificate')}
                                disabled={uploadingVendorId === vendor._id}
                              />
                            </label>
                            {vendor.uploadedCertificate && (
                              <div className="flex items-center gap-1">
                                <a href={vendor.uploadedCertificate} target="_blank" rel="noopener noreferrer" className="text-[9px] font-bold text-[#0066FF] hover:underline">
                                  View
                                </a>
                                <button onClick={() => handleDocumentDelete(vendor._id, 'certificate')} className="text-red-500 hover:text-red-700 ml-1">
                                  <X size={10} />
                                </button>
                              </div>
                            )}
                          </div>
                          <div className="flex items-center gap-2">
                            <label className="cursor-pointer bg-purple-50 hover:bg-purple-100 text-purple-600 border border-purple-200/80 text-[10px] font-black px-2 py-1 rounded-lg inline-flex items-center gap-1.5 shadow-sm transition-all whitespace-nowrap">
                              <Upload size={10} />
                              {uploadingVendorId === vendor._id ? 'Uploading...' : 'Upload Inv'}
                              <input
                                type="file"
                                className="hidden"
                                accept=".pdf,image/jpeg,image/png,image/webp,image/avif"
                                onChange={(e) => handleDocumentUpload(e, vendor._id, 'invoice')}
                                disabled={uploadingVendorId === vendor._id}
                              />
                            </label>
                            {vendor.uploadedInvoice && (
                              <div className="flex items-center gap-1">
                                <a href={vendor.uploadedInvoice} target="_blank" rel="noopener noreferrer" className="text-[9px] font-bold text-purple-600 hover:underline">
                                  View
                                </a>
                                <button onClick={() => handleDocumentDelete(vendor._id, 'invoice')} className="text-red-500 hover:text-red-700 ml-1">
                                  <X size={10} />
                                </button>
                              </div>
                            )}
                          </div>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
            {loadingMore && (
              <div className="flex justify-center items-center py-6 text-slate-400">
                <RefreshCw size={20} className="animate-spin mr-2" />
                <span className="font-semibold text-xs">Loading more vendors...</span>
              </div>
            )}
          </div>
        </div>
      )}
      {/* Add Vendor Modal */}
      {/* Column Mapping Modal */}
      {isColumnMappingModalOpen && (
        <div className="fixed inset-0 bg-[#0B1E43]/60 backdrop-blur-sm flex items-center justify-center p-4 z-[65]">
          <div className="bg-white rounded-3xl w-full max-w-md overflow-hidden shadow-2xl flex flex-col">
            <div className="bg-gradient-to-r from-[#0B1E43] to-[#1a3668] p-6 flex justify-between items-center text-white">
              <div>
                <h2 className="text-xl font-black tracking-tight">Map Excel Columns</h2>
                <p className="text-blue-200 text-xs font-medium mt-1">Select which columns match our required fields</p>
              </div>
              <button onClick={() => setIsColumnMappingModalOpen(false)} className="text-blue-200 hover:text-white transition-colors bg-white/5 hover:bg-white/10 p-2 rounded-xl">
                <X size={20} />
              </button>
            </div>
            
            <div className="p-6 space-y-5">
              <div className="space-y-2">
                <label className="text-sm font-bold text-slate-700 flex items-center gap-1">
                  Email Column <span className="text-red-500">*</span>
                </label>
                <select
                  value={selectedEmailColumn}
                  onChange={(e) => setSelectedEmailColumn(e.target.value)}
                  className="w-full bg-slate-50 border border-slate-200 text-slate-900 font-medium rounded-xl px-4 py-3 text-sm focus:outline-none focus:ring-2 focus:ring-[#0066FF]/20 focus:border-[#0066FF] transition-all"
                >
                  <option value="" disabled>Select Email Column</option>
                  {bulkHeaders.map(h => <option key={h} value={h}>{h}</option>)}
                </select>
                <p className="text-[10px] text-slate-500">This column must contain the vendor's registered email address.</p>
              </div>

              <div className="space-y-2">
                <label className="text-sm font-bold text-slate-700">
                  Amount / Limit Column <span className="text-slate-400 font-normal">(Optional)</span>
                </label>
                <select
                  value={selectedAmountColumn}
                  onChange={(e) => setSelectedAmountColumn(e.target.value)}
                  className="w-full bg-slate-50 border border-slate-200 text-slate-900 font-medium rounded-xl px-4 py-3 text-sm focus:outline-none focus:ring-2 focus:ring-[#0066FF]/20 focus:border-[#0066FF] transition-all"
                >
                  <option value="">-- No Amount Column (Will default to 5,00,000) --</option>
                  {bulkHeaders.map(h => <option key={h} value={h}>{h}</option>)}
                </select>
                <p className="text-[10px] text-slate-500">If left blank, all extracted vendors will receive the default 5,00,000 limit.</p>
              </div>
            </div>

            <div className="p-6 border-t border-slate-100 bg-slate-50 flex justify-end gap-3">
              <button 
                onClick={() => setIsColumnMappingModalOpen(false)}
                className="px-6 py-2.5 text-sm font-bold text-slate-600 bg-white border border-slate-200 hover:bg-slate-50 hover:text-slate-900 rounded-xl transition-all shadow-sm"
              >
                Cancel
              </button>
              <button 
                onClick={handleColumnMappingSubmit}
                disabled={!selectedEmailColumn}
                className="px-6 py-2.5 text-sm font-black text-white bg-[#0066FF] hover:bg-blue-600 hover:shadow-lg hover:shadow-blue-500/25 rounded-xl transition-all disabled:opacity-50 disabled:cursor-not-allowed flex items-center gap-2"
              >
                Next Step <ChevronDown size={16} className="-rotate-90" />
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Bulk Verification Modal */}
      {isBulkModalOpen && (
        <div className="fixed inset-0 bg-[#0B1E43]/60 backdrop-blur-sm flex items-center justify-center p-4 z-[60]">
          <div className="bg-white rounded-3xl w-full max-w-3xl overflow-hidden shadow-2xl flex flex-col max-h-[90vh]">
            <div className="bg-gradient-to-r from-[#0B1E43] to-[#1a3668] p-6 flex justify-between items-center text-white shrink-0">
              <div>
                <h2 className="text-xl font-black tracking-tight flex items-center gap-2">Bulk Verify Vendors</h2>
                <p className="text-blue-200 text-xs font-medium mt-1">Review extracted vendors and choose limit type</p>
              </div>
              <button onClick={() => setIsBulkModalOpen(false)} className="text-blue-200 hover:text-white transition-colors bg-white/5 hover:bg-white/10 p-2 rounded-xl">
                <X size={20} />
              </button>
            </div>
            
            <div className="p-6 overflow-y-auto flex-1 space-y-4">
              <div className="bg-blue-50 border border-blue-100 rounded-xl p-4 flex items-center justify-between">
                <div>
                  <h3 className="text-sm font-bold text-blue-900">Limit Destination</h3>
                  <p className="text-xs text-blue-700 mt-1">Choose where the extracted limit should be applied for these vendors.</p>
                </div>
                <select
                  value={bulkLimitType}
                  onChange={(e) => setBulkLimitType(e.target.value)}
                  className="bg-white border border-blue-200 text-blue-900 font-bold rounded-lg px-4 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
                >
                  <option value="preApproved">Pre-Approved Limit</option>
                  <option value="walletBalance">Actual Wallet Balance</option>
                </select>
              </div>

              <div className="bg-white border border-slate-200 rounded-2xl overflow-hidden">
                <table className="w-full text-left">
                  <thead className="bg-slate-50 text-slate-500 uppercase text-[10px] font-black tracking-widest border-b border-slate-200">
                    <tr>
                      <th className="px-4 py-3">#</th>
                      <th className="px-4 py-3">Email</th>
                      <th className="px-4 py-3 text-right">Limit Assigned (₹)</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {bulkVendorsData.map((v, i) => (
                      <tr key={i} className="hover:bg-slate-50/50">
                        <td className="px-4 py-3 text-xs text-slate-400 font-bold">{i + 1}</td>
                        <td className="px-4 py-3 text-sm text-slate-700 font-medium">{v.email}</td>
                        <td className="px-4 py-3 text-sm font-bold text-[#0066FF] text-right">
                          {v.amount !== null ? v.amount.toLocaleString('en-IN') : <span className="text-amber-500">5,00,000 (Default)</span>}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>

            <div className="p-6 border-t border-slate-100 bg-slate-50 flex justify-end gap-3 shrink-0">
              <button 
                onClick={() => setIsBulkModalOpen(false)}
                className="px-6 py-2.5 text-sm font-bold text-slate-600 bg-white border border-slate-200 hover:bg-slate-50 hover:text-slate-900 rounded-xl transition-all shadow-sm"
              >
                Cancel
              </button>
              <button 
                onClick={handleBulkSubmit}
                disabled={bulkUploading}
                className="px-6 py-2.5 text-sm font-black text-white bg-[#0066FF] hover:bg-blue-600 hover:shadow-lg hover:shadow-blue-500/25 rounded-xl transition-all disabled:opacity-50 disabled:cursor-not-allowed flex items-center gap-2"
              >
                {bulkUploading ? <Loader2 size={18} className="animate-spin" /> : <CheckCircle2 size={18} />}
                Confirm & Process ({bulkVendorsData.length})
              </button>
            </div>
          </div>
        </div>
      )}

      {showAddModal && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-slate-900/50 backdrop-blur-sm">
          <div className="bg-white rounded-2xl shadow-xl w-full max-w-md overflow-hidden">
            <div className="p-4 border-b border-slate-100 flex justify-between items-center bg-slate-50">
              <h2 className="text-lg font-black text-slate-800">Add New Vendor</h2>
              <button onClick={() => setShowAddModal(false)} className="text-slate-400 hover:text-rose-500 transition-colors">
                <X size={20} />
              </button>
            </div>
            <form onSubmit={handleAddVendor} className="p-5 space-y-4">
              <div>
                <label className="block text-xs font-bold text-slate-600 mb-1">Full Name *</label>
                <input required type="text" value={addFormData.name} onChange={e => setAddFormData({ ...addFormData, name: e.target.value })} className="w-full px-3 py-2 border border-slate-200 rounded-lg text-sm focus:outline-none focus:border-blue-500" placeholder="Enter name" />
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-600 mb-1">Email Address *</label>
                <input required type="email" value={addFormData.email} onChange={e => setAddFormData({ ...addFormData, email: e.target.value })} className="w-full px-3 py-2 border border-slate-200 rounded-lg text-sm focus:outline-none focus:border-blue-500" placeholder="Enter email" />
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-600 mb-1">Phone Number *</label>
                <input required type="tel" value={addFormData.phone} onChange={e => {
                  const newPhone = e.target.value;
                  const inferredCountry = getCountryFromPhone(newPhone);
                  setAddFormData({ ...addFormData, phone: newPhone, country: inferredCountry || addFormData.country });
                }} className="w-full px-3 py-2 border border-slate-200 rounded-lg text-sm focus:outline-none focus:border-blue-500" placeholder="Enter phone" />
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-600 mb-1">Password</label>
                <input type="text" value={addFormData.password} onChange={e => setAddFormData({ ...addFormData, password: e.target.value })} className="w-full px-3 py-2 border border-slate-200 rounded-lg text-sm focus:outline-none focus:border-blue-500" placeholder="Leave blank to auto-generate" />
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-600 mb-1">Company Name</label>
                <input type="text" value={addFormData.company} onChange={e => setAddFormData({ ...addFormData, company: e.target.value })} className="w-full px-3 py-2 border border-slate-200 rounded-lg text-sm focus:outline-none focus:border-blue-500" placeholder="Enter company name (optional)" />
              </div>
              <div className="grid grid-cols-3 gap-4">
                <div>
                  <label className="block text-xs font-bold text-slate-600 mb-1">Country</label>
                  <input type="text" value={addFormData.country} onChange={e => setAddFormData({ ...addFormData, country: e.target.value })} className="w-full px-3 py-2 border border-slate-200 rounded-lg text-sm focus:outline-none focus:border-blue-500" placeholder="Enter country" />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-600 mb-1">State</label>
                  <input type="text" value={addFormData.state} onChange={e => setAddFormData({ ...addFormData, state: e.target.value })} className="w-full px-3 py-2 border border-slate-200 rounded-lg text-sm focus:outline-none focus:border-blue-500" placeholder="Enter state" />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-600 mb-1">City</label>
                  <input type="text" value={addFormData.city} onChange={e => setAddFormData({ ...addFormData, city: e.target.value })} className="w-full px-3 py-2 border border-slate-200 rounded-lg text-sm focus:outline-none focus:border-blue-500" placeholder="Enter city" />
                </div>
              </div>
              <div className="pt-2 flex justify-end gap-3">
                <button type="button" onClick={() => setShowAddModal(false)} className="px-4 py-2 text-sm font-bold text-slate-600 bg-slate-100 rounded-xl hover:bg-slate-200 transition-colors">Cancel</button>
                <button type="submit" disabled={addingVendor} className="px-4 py-2 text-sm font-bold text-white bg-blue-600 rounded-xl hover:bg-blue-700 transition-colors disabled:opacity-50 flex items-center gap-2">
                  {addingVendor ? <Loader2 size={16} className="animate-spin" /> : <ShieldCheck size={16} />}
                  {addingVendor ? 'Creating...' : 'Create Vendor'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Credit Vendor Modal */}
      {showCreditModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/50 backdrop-blur-sm">
          <div className="bg-white rounded-2xl shadow-xl w-full max-w-md overflow-hidden">
            <div className="p-5 border-b border-slate-100 flex justify-between items-center bg-slate-50">
              <h2 className="text-lg font-black text-[#0B1E43]">Manage Credit Limits</h2>
              <button
                onClick={() => setShowCreditModal(false)}
                className="p-2 text-slate-400 hover:text-slate-600 hover:bg-slate-200/50 rounded-xl transition-colors"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleUpdateCredit} className="p-5 space-y-4">
              <div>
                <label className="block text-xs font-bold text-slate-600 uppercase tracking-wider mb-1.5">Takes Credit (Days)</label>
                <p className="text-[10px] text-slate-400 mb-2 font-medium">How many days of credit does this vendor need?</p>
                <input
                  type="number"
                  required
                  min="0"
                  value={creditFormData.takesCreditDays}
                  onChange={(e) => setCreditFormData(prev => ({ ...prev, takesCreditDays: e.target.value }))}
                  className="w-full px-4 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-sm font-semibold text-[#0B1E43] focus:outline-none focus:border-[#0066FF] focus:ring-1 focus:ring-[#0066FF]/20"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-600 uppercase tracking-wider mb-1.5">Gives Credit (Days)</label>
                <p className="text-[10px] text-slate-400 mb-2 font-medium">How many days of credit does this vendor provide?</p>
                <input
                  type="number"
                  required
                  min="0"
                  value={creditFormData.givesCreditDays}
                  onChange={(e) => setCreditFormData(prev => ({ ...prev, givesCreditDays: e.target.value }))}
                  className="w-full px-4 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-sm font-semibold text-[#0B1E43] focus:outline-none focus:border-[#0066FF] focus:ring-1 focus:ring-[#0066FF]/20"
                />
              </div>

              <div className="pt-4 flex justify-end gap-3">
                <button
                  type="button"
                  onClick={() => setShowCreditModal(false)}
                  className="px-5 py-2.5 text-sm font-bold text-slate-600 hover:text-slate-800 transition-colors"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={creditingVendor}
                  className="px-6 py-2.5 bg-[#0066FF] hover:bg-[#0052cc] text-white text-sm font-bold rounded-xl shadow-lg shadow-[#0066FF]/20 transition-all flex items-center gap-2 disabled:opacity-70"
                >
                  {creditingVendor ? <Loader2 className="w-4 h-4 animate-spin" /> : null}
                  Save Limits
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Activity Modal */}
      {activityModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#0B1E43]/40 backdrop-blur-sm">
          <div className="bg-white rounded-3xl w-full max-w-4xl max-h-[90vh] overflow-hidden flex flex-col shadow-2xl">
            <div className="flex justify-between items-center p-6 border-b border-slate-100 bg-gradient-to-r from-indigo-50/50 to-white">
              <div>
                <h3 className="text-xl font-extrabold text-[#0B1E43] flex items-center gap-2">
                  <Activity className="text-indigo-600" size={24} />
                  Vendor Activity History
                </h3>
                {activityData?.vendor && (
                  <p className="text-xs text-slate-500 font-bold mt-1">
                    {activityData.vendor.name} - {activityData.vendor.company}
                  </p>
                )}
              </div>
              <button
                onClick={() => setActivityModalOpen(false)}
                className="p-2 text-slate-400 hover:text-rose-500 hover:bg-rose-50 rounded-xl transition-colors cursor-pointer"
              >
                <X size={20} />
              </button>
            </div>

            <div className="p-6 overflow-y-auto">
              {loadingActivity ? (
                <div className="flex flex-col items-center justify-center py-12">
                  <Loader2 className="w-10 h-10 text-indigo-600 animate-spin mb-4" />
                  <p className="text-slate-500 font-bold">Loading activity data...</p>
                </div>
              ) : activityData ? (
                <div className="space-y-6">
                  {/* Last Login Card */}
                  <div className="bg-white border border-slate-100 p-5 rounded-2xl shadow-sm flex items-center justify-between">
                    <div className="flex items-center gap-4">
                      <div className="w-12 h-12 bg-indigo-50 rounded-xl flex items-center justify-center text-indigo-600">
                        <LogIn size={20} />
                      </div>
                      <div>
                        <p className="text-[10px] uppercase tracking-widest text-slate-400 font-black mb-1">Last Login Date</p>
                        <p className="font-bold text-slate-700">
                          {activityData.vendor.lastActive
                            ? new Date(activityData.vendor.lastActive).toLocaleString('en-IN', { dateStyle: 'medium', timeStyle: 'short' })
                            : 'Never'
                          }
                        </p>
                      </div>
                    </div>
                    <div>
                      <p className="text-[10px] uppercase tracking-widest text-slate-400 font-black mb-1 text-right">Account Created</p>
                      <p className="font-bold text-slate-700">
                        {new Date(activityData.vendor.createdAt).toLocaleDateString('en-IN', { dateStyle: 'medium' })}
                      </p>
                    </div>
                  </div>

                  {/* Stats Grid */}
                  <div className="grid grid-cols-2 gap-4">
                    <div className="bg-white border border-slate-100 p-4 rounded-xl shadow-sm">
                      <p className="text-[10px] uppercase tracking-widest text-slate-400 font-black mb-1">Total Accepted</p>
                      <p className="text-2xl font-black text-slate-700">{activityData.history.length}</p>
                    </div>
                    <div className="bg-white border border-slate-100 p-4 rounded-xl shadow-sm">
                      <p className="text-[10px] uppercase tracking-widest text-slate-400 font-black mb-1">This Month Accepted</p>
                      <p className="text-2xl font-black text-indigo-600">
                        {activityData.history.filter(h => {
                          const date = new Date(h.acceptedAt);
                          const now = new Date();
                          return date.getMonth() === now.getMonth() && date.getFullYear() === now.getFullYear();
                        }).length}
                      </p>
                    </div>
                  </div>

                  {/* Accepted Enquiries Table */}
                  <div>
                    <h4 className="text-sm font-extrabold text-[#0B1E43] uppercase tracking-wider mb-4 flex items-center justify-between">
                      Accepted Enquiries ({activityData.history.length})
                    </h4>

                    {activityData.history.length === 0 ? (
                      <div className="bg-slate-50 border border-dashed border-slate-200 rounded-2xl p-8 text-center">
                        <p className="text-slate-400 font-bold">No accepted enquiries found for this vendor.</p>
                      </div>
                    ) : (
                      <div className="border border-slate-100 rounded-2xl overflow-hidden">
                        <table className="w-full text-left text-sm">
                          <thead className="bg-[#f8fafc] text-[#0B1E43] text-[10px] font-black uppercase tracking-widest border-b border-slate-100">
                            <tr>
                              <th className="p-4">Action Date (Accepted)</th>
                              <th className="p-4">Creation Date</th>
                              <th className="p-4">Route</th>
                              <th className="p-4">Type</th>
                              <th className="p-4 text-center">Nature</th>
                              <th className="p-4 text-center">Action</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-slate-50">
                            {activityData.history.map((item, idx) => (
                              <tr key={idx} className="hover:bg-slate-50/50 transition-colors">
                                <td className="p-4 font-bold text-green-600">
                                  {new Date(item.acceptedAt).toLocaleString('en-IN', { day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' })}
                                </td>
                                <td className="p-4 font-bold text-slate-600 text-xs">
                                  {new Date(item.enquiryCreated).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' })}
                                </td>
                                <td className="p-4 font-bold text-slate-700">
                                  {item.fromLocation} <span className="text-slate-400 mx-1">→</span> {item.toLocation}
                                </td>
                                <td className="p-4 uppercase text-[10px] font-black tracking-widest text-slate-500">
                                  {item.type}
                                </td>
                                <td className="p-4 text-center">
                                  <span className={`px-2 py-1 rounded-lg text-[9px] font-black uppercase tracking-wider ${item.isDirect ? 'bg-purple-100 text-purple-700' : 'bg-blue-100 text-blue-700'}`}>
                                    {item.isDirect ? 'Direct' : 'Public'}
                                  </span>
                                </td>
                                <td className="p-4 text-center">
                                  <button
                                    onClick={() => handleUnacceptEnquiry(activityData.vendor._id, item.enquiryId)}
                                    className="px-3 py-1 bg-rose-50 text-rose-600 hover:bg-rose-100 font-black uppercase text-[9px] tracking-wider rounded-lg transition-colors border border-rose-100"
                                    title="Revert Acceptance"
                                  >
                                    Revoke
                                  </button>
                                </td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    )}
                  </div>
                </div>
              ) : (
                <div className="text-center text-red-500 font-bold py-8">Failed to load data.</div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Edit Vendor Modal */}
      {showEditModal && (
        <div className="fixed inset-0 bg-slate-900/50 backdrop-blur-sm flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-3xl w-full max-w-lg max-h-[85vh] flex flex-col overflow-hidden shadow-2xl border border-slate-200">
            <div className="bg-[#f8fafc] p-6 border-b border-slate-100 flex justify-between items-center shrink-0">
              <div>
                <h3 className="text-xl font-black text-[#0B1E43]">Edit Vendor Details</h3>
                <p className="text-xs text-slate-500 font-bold mt-1">Update vendor's profile information</p>
              </div>
              <button
                onClick={() => setShowEditModal(false)}
                className="p-2 hover:bg-slate-200 rounded-full transition-colors text-slate-400"
              >
                <X size={20} />
              </button>
            </div>

            <form onSubmit={handleEditVendor} className="p-6 space-y-4 overflow-y-auto">
              <div>
                <label className="block text-[10px] font-black uppercase tracking-wider text-slate-500 mb-1.5">Company Name</label>
                <input
                  type="text"
                  required
                  value={editFormData.company}
                  onChange={(e) => setEditFormData({ ...editFormData, company: e.target.value })}
                  className="w-full bg-slate-50 border border-slate-200 rounded-xl px-4 py-2.5 text-sm font-bold text-slate-700 focus:outline-none focus:border-[#0066FF] focus:ring-1 focus:ring-[#0066FF] transition-all"
                  placeholder="Company Name"
                />
              </div>

              <div>
                <label className="block text-[10px] font-black uppercase tracking-wider text-slate-500 mb-1.5">Email Address</label>
                <input
                  type="email"
                  required
                  value={editFormData.email}
                  onChange={(e) => setEditFormData({ ...editFormData, email: e.target.value })}
                  className="w-full bg-slate-50 border border-slate-200 rounded-xl px-4 py-2.5 text-sm font-bold text-slate-700 focus:outline-none focus:border-[#0066FF] focus:ring-1 focus:ring-[#0066FF] transition-all"
                  placeholder="vendor@company.com"
                />
              </div>

              <div>
                <label className="block text-[10px] font-black uppercase tracking-wider text-slate-500 mb-1.5">Phone Number</label>
                <input
                  type="text"
                  value={editFormData.phone}
                  onChange={(e) => {
                    const newPhone = e.target.value;
                    const inferredCountry = getCountryFromPhone(newPhone);
                    setEditFormData({ ...editFormData, phone: newPhone, country: inferredCountry || editFormData.country });
                  }}
                  className="w-full bg-slate-50 border border-slate-200 rounded-xl px-4 py-2.5 text-sm font-bold text-slate-700 focus:outline-none focus:border-[#0066FF] focus:ring-1 focus:ring-[#0066FF] transition-all"
                  placeholder="+91..."
                />
              </div>

              <div>
                <label className="block text-[10px] font-black uppercase tracking-wider text-slate-500 mb-1.5">Country</label>
                <input
                  type="text"
                  value={editFormData.country}
                  onChange={(e) => setEditFormData({ ...editFormData, country: e.target.value })}
                  className="w-full bg-slate-50 border border-slate-200 rounded-xl px-4 py-2.5 text-sm font-bold text-slate-700 focus:outline-none focus:border-[#0066FF] focus:ring-1 focus:ring-[#0066FF] transition-all"
                  placeholder="India"
                />
              </div>

              {/* Created Date and Approved Date */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2 border-t border-slate-100">
                <div>
                  <label className="block text-[10px] font-black uppercase tracking-wider text-slate-500 mb-1.5">
                    Created Date
                  </label>
                  <input
                    type="datetime-local"
                    value={editFormData.createdAt || ''}
                    onClick={(e) => {
                      try { e.target.showPicker(); } catch (err) { }
                    }}
                    onChange={(e) => setEditFormData({ ...editFormData, createdAt: e.target.value })}
                    className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-xs font-bold text-slate-700 focus:outline-none focus:border-[#0066FF] focus:ring-1 focus:ring-[#0066FF] transition-all cursor-pointer"
                  />
                  <p className="text-[10px] text-slate-400 mt-1 font-medium">Original registration date</p>
                </div>

                <div>
                  <div className="flex justify-between items-center mb-1.5">
                    <label className="block text-[10px] font-black uppercase tracking-wider text-slate-500">
                      Approved Date
                    </label>
                    {editFormData.createdAt && (
                      <button
                        type="button"
                        onClick={() => setEditFormData({ ...editFormData, approvedAt: editFormData.createdAt })}
                        className="text-[10px] font-bold text-[#0066FF] hover:underline"
                        title="Set Approved Date same as Created Date"
                      >
                        Same as Created
                      </button>
                    )}
                  </div>
                  <input
                    type="datetime-local"
                    value={editFormData.approvedAt || ''}
                    onClick={(e) => {
                      try { e.target.showPicker(); } catch (err) { }
                    }}
                    onChange={(e) => setEditFormData({ ...editFormData, approvedAt: e.target.value })}
                    className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-xs font-bold text-slate-700 focus:outline-none focus:border-[#0066FF] focus:ring-1 focus:ring-[#0066FF] transition-all cursor-pointer"
                  />
                  <p className="text-[10px] text-slate-400 mt-1 font-medium">Enquiry visibility start date</p>
                </div>
              </div>

              <div>
                <label className="block text-[10px] font-black uppercase tracking-wider text-slate-500 mb-1.5">Services</label>
                <div className="flex flex-wrap gap-2">
                  {['Air', 'Sea', 'Land', 'Warehouse', 'CHA'].map(service => (
                    <label key={service} className="flex items-center gap-2 text-sm font-bold text-slate-700 bg-slate-50 border border-slate-200 px-3 py-1.5 rounded-lg cursor-pointer hover:bg-slate-100">
                      <input
                        type="checkbox"
                        className="w-4 h-4 accent-[#0066FF]"
                        checked={editFormData.services?.includes(service)}
                        onChange={(e) => {
                          const updatedServices = e.target.checked
                            ? [...(editFormData.services || []), service]
                            : (editFormData.services || []).filter(s => s !== service);
                          setEditFormData({ ...editFormData, services: updatedServices });
                        }}
                      />
                      {service}
                    </label>
                  ))}
                </div>
              </div>

              <div>
                <label className="block text-[10px] font-black uppercase tracking-wider text-slate-500 mb-1.5">Vendor Types</label>
                <div className="flex flex-wrap gap-2">
                  {['Freight forwarder', 'CHA', 'Transporter', 'PTL Franchise partner'].map(type => (
                    <label key={type} className="flex items-center gap-2 text-sm font-bold text-slate-700 bg-slate-50 border border-slate-200 px-3 py-1.5 rounded-lg cursor-pointer hover:bg-slate-100">
                      <input
                        type="checkbox"
                        className="w-4 h-4 accent-[#0066FF]"
                        checked={editFormData.vendorTypes?.includes(type)}
                        onChange={(e) => {
                          const updatedTypes = e.target.checked
                            ? [...(editFormData.vendorTypes || []), type]
                            : (editFormData.vendorTypes || []).filter(t => t !== type);
                          setEditFormData({ ...editFormData, vendorTypes: updatedTypes });
                        }}
                      />
                      {type}
                    </label>
                  ))}
                </div>
              </div>

              <div className="pt-4 flex gap-3">
                <button
                  type="button"
                  onClick={() => setShowEditModal(false)}
                  className="flex-1 py-3 rounded-xl text-sm font-black uppercase tracking-wider bg-slate-100 text-slate-600 hover:bg-slate-200 transition-colors"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={editingVendor}
                  className="flex-1 py-3 rounded-xl text-sm font-black uppercase tracking-wider bg-[#0066FF] text-white hover:bg-[#0052cc] transition-colors shadow-[0_10px_20px_rgba(0,102,255,0.2)] hover:shadow-[0_10px_20px_rgba(0,102,255,0.3)] disabled:opacity-50 flex items-center justify-center gap-2"
                >
                  {editingVendor ? <><Loader2 size={16} className="animate-spin" /> Saving...</> : 'Save Changes'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Verify Documents Modal */}
      {showVerifyModal && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-slate-900/50 backdrop-blur-sm">
          <div className="bg-white rounded-2xl shadow-xl w-full max-w-md overflow-hidden">
            <div className="p-4 border-b border-slate-100 flex justify-between items-center bg-slate-50">
              <h2 className="text-lg font-black text-slate-800">Verify Vendor Documents</h2>
              <button onClick={() => setShowVerifyModal(false)} className="text-slate-400 hover:text-rose-500 transition-colors">
                <X size={20} />
              </button>
            </div>
            <form onSubmit={handleVerifyDocumentsSubmit} className="p-5 space-y-4">
              <div>
                <label className="block text-xs font-bold text-slate-600 mb-1">GST Number</label>
                <input required type="text" value={verifyFormData.gst} onChange={e => setVerifyFormData({ ...verifyFormData, gst: e.target.value.toUpperCase() })} className="w-full px-3 py-2 border border-slate-200 rounded-lg text-sm focus:outline-none focus:border-blue-500" placeholder="Enter GST" />
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-600 mb-1">PAN Number</label>
                <input required type="text" value={verifyFormData.pan} onChange={e => setVerifyFormData({ ...verifyFormData, pan: e.target.value.toUpperCase() })} className="w-full px-3 py-2 border border-slate-200 rounded-lg text-sm focus:outline-none focus:border-blue-500" placeholder="Enter PAN" />
              </div>

              <div className="pt-2 flex justify-end gap-3">
                <button type="button" onClick={() => setShowVerifyModal(false)} className="px-4 py-2 text-sm font-bold text-slate-600 bg-slate-100 rounded-xl hover:bg-slate-200 transition-colors">Cancel</button>
                <button type="submit" disabled={verifyingVendor} className="px-4 py-2 text-sm font-bold text-white bg-blue-600 rounded-xl hover:bg-blue-700 transition-colors disabled:opacity-50 flex items-center gap-2">
                  {verifyingVendor ? <Loader2 size={16} className="animate-spin" /> : <ShieldCheck size={16} />}
                  {verifyingVendor ? 'Verifying...' : 'Verify & Approve'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Duplicate Branch Confirmation Modal */}
      {showDuplicateModal && duplicateVendorInfo && (
        <div className="fixed inset-0 z-[110] flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm overflow-y-auto">
          <div className="bg-white rounded-2xl shadow-xl w-full max-w-md overflow-hidden border border-amber-200 my-8">
            <div className="p-4 border-b border-amber-100 flex items-center gap-3 bg-amber-50 sticky top-0">
              <AlertCircle className="text-amber-500" size={24} />
              <h2 className="text-lg font-black text-amber-800">Duplicate Record Found</h2>
            </div>

            <div className="p-5 space-y-4">
              {!showBranchForm ? (
                <>
                  <p className="text-sm font-medium text-slate-700">
                    The PAN you entered is already linked to another vendor account:
                  </p>
                  <div className="bg-slate-50 p-3 rounded-lg border border-slate-200 text-sm">
                    <p><strong>Company:</strong> {duplicateVendorInfo.company || 'N/A'}</p>
                    <p><strong>Email:</strong> {duplicateVendorInfo.email || 'N/A'}</p>
                    <p><strong>Phone:</strong> {duplicateVendorInfo.phone || 'N/A'}</p>
                    <p><strong>GST:</strong> {duplicateVendorInfo.gst || 'N/A'}</p>
                    <p><strong>PAN:</strong> {duplicateVendorInfo.pan || 'N/A'}</p>
                  </div>
                  <p className="text-sm font-bold text-slate-800">
                    Is this vendor another branch of the above company?
                  </p>
                  <div className="pt-2 flex flex-col gap-3">
                    <button
                      onClick={() => setShowBranchForm(true)}
                      className="w-full px-4 py-2.5 text-sm font-bold text-white bg-amber-500 rounded-xl hover:bg-amber-600 transition-colors flex items-center justify-center gap-2 shadow-sm shadow-amber-500/20"
                    >
                      <Building size={16} />
                      Yes, this is another branch
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setShowDuplicateModal(false);
                        setShowBranchForm(false);
                      }}
                      className="w-full px-4 py-2.5 text-sm font-bold text-slate-600 bg-slate-100 rounded-xl hover:bg-slate-200 transition-colors text-center"
                    >
                      No, cancel verification
                    </button>
                  </div>
                </>
              ) : (
                <form onSubmit={(e) => handleVerifyDocumentsSubmit(e, duplicateVendorInfo._id)} className="space-y-4">
                  <div className="bg-blue-50/50 p-3 rounded-lg border border-blue-100 mb-4">
                    <p className="text-xs font-bold text-blue-800 mb-1">Creating Branch for: {duplicateVendorInfo.company}</p>
                    <p className="text-[10px] font-medium text-blue-600">Please provide the branch's unique GST. PAN can be the same or edited. Address is optional.</p>
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-slate-600 mb-1">Branch GST Number *</label>
                    <input required type="text" value={branchFormData.gst} onChange={e => setBranchFormData({ ...branchFormData, gst: e.target.value.toUpperCase() })} className="w-full px-3 py-2 border border-slate-200 rounded-lg text-sm focus:outline-none focus:border-blue-500" placeholder="Enter branch's unique GST" />
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-slate-600 mb-1">Branch PAN Number *</label>
                    <input required type="text" value={branchFormData.pan} onChange={e => setBranchFormData({ ...branchFormData, pan: e.target.value.toUpperCase() })} className="w-full px-3 py-2 border border-slate-200 rounded-lg text-sm focus:outline-none focus:border-blue-500" placeholder="Enter branch's PAN" />
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-slate-600 mb-1">Branch Address (Optional)</label>
                    <textarea value={branchFormData.address} onChange={e => setBranchFormData({ ...branchFormData, address: e.target.value })} className="w-full px-3 py-2 border border-slate-200 rounded-lg text-sm focus:outline-none focus:border-blue-500 h-20 resize-none" placeholder="Enter full branch address" />
                  </div>

                  <div className="pt-4 flex flex-col gap-3">
                    <button
                      type="submit"
                      disabled={verifyingVendor}
                      className="w-full px-4 py-2.5 text-sm font-bold text-white bg-blue-600 rounded-xl hover:bg-blue-700 transition-colors disabled:opacity-50 flex items-center justify-center gap-2"
                    >
                      {verifyingVendor ? <Loader2 size={16} className="animate-spin" /> : <ShieldCheck size={16} />}
                      Verify & Link Branch
                    </button>
                    <button
                      type="button"
                      onClick={() => setShowBranchForm(false)}
                      className="w-full px-4 py-2.5 text-sm font-bold text-slate-600 bg-slate-100 rounded-xl hover:bg-slate-200 transition-colors text-center"
                    >
                      Back
                    </button>
                  </div>
                </form>
              )}
            </div>
          </div>
        </div>
      )}
      {/* System Log Modal */}
      {systemLogModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#0B1E43]/40 backdrop-blur-sm">
          <div className="bg-white rounded-3xl w-full max-w-4xl max-h-[90vh] overflow-hidden flex flex-col shadow-2xl">
            <div className="flex justify-between items-center p-6 border-b border-slate-100 bg-gradient-to-r from-purple-50/50 to-white">
              <div>
                <h3 className="text-xl font-extrabold text-[#0B1E43] flex items-center gap-2">
                  <svg className="text-purple-600 w-6 h-6" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
                  </svg>
                  Vendor Audit Log
                </h3>
                <p className="text-xs text-slate-500 font-bold mt-1">
                  {systemLogVendorName}
                </p>
              </div>
              <button
                onClick={() => setSystemLogModalOpen(false)}
                className="p-2 text-slate-400 hover:text-rose-500 hover:bg-rose-50 rounded-xl transition-colors cursor-pointer"
              >
                <X size={20} />
              </button>
            </div>
            
            <div className="p-6 overflow-y-auto flex-1 bg-slate-50/30">
              {loadingSystemLog ? (
                <div className="flex flex-col items-center justify-center py-20">
                  <div className="w-10 h-10 border-4 border-slate-200 border-t-purple-600 rounded-full animate-spin"></div>
                  <p className="text-sm font-bold text-slate-500 mt-4">Loading audit logs...</p>
                </div>
              ) : !systemLogData || systemLogData.length === 0 ? (
                <div className="flex flex-col items-center justify-center py-20 text-center">
                  <div className="w-16 h-16 bg-slate-100 rounded-2xl flex items-center justify-center mb-4">
                    <AlertCircle className="text-slate-400" size={32} />
                  </div>
                  <h4 className="text-lg font-black text-slate-700">No logs found</h4>
                  <p className="text-sm text-slate-500 mt-1 max-w-sm">
                    No system activity has been recorded for this vendor yet.
                  </p>
                </div>
              ) : (
                <div className="space-y-4">
                  {systemLogData.map((log) => (
                    <div key={log._id} className="bg-white border border-slate-200 rounded-xl p-4 shadow-sm flex flex-col gap-2">
                      <div className="flex justify-between items-start">
                        <span className="px-2.5 py-1 bg-purple-100 text-purple-700 text-[10px] font-black uppercase tracking-wider rounded-lg">
                          {log.action}
                        </span>
                        <span className="text-xs font-bold text-slate-400">
                          {new Date(log.createdAt).toLocaleString()}
                        </span>
                      </div>
                      <p className="text-sm font-semibold text-slate-700 mt-1">{log.details}</p>
                      <div className="flex items-center gap-2 mt-2">
                        <span className={`px-2 py-0.5 rounded text-[10px] font-bold uppercase ${log.performedByRole === 'admin' ? 'bg-blue-100 text-blue-700' : log.performedByRole === 'vendor' ? 'bg-emerald-100 text-emerald-700' : 'bg-slate-100 text-slate-600'}`}>
                          {log.performedByRole}
                        </span>
                        {log.performedBy && (
                          <span className="text-xs text-slate-500 font-medium">
                            {log.performedBy.name} ({log.performedBy.email})
                          </span>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      )}
      {/* Wallet Management Modal */}
      {showWalletModal && walletVendor && (
        <div className="fixed inset-0 z-[110] flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm overflow-y-auto">
          <div className="bg-white rounded-3xl shadow-2xl w-full max-w-2xl overflow-hidden border border-slate-200 my-8 flex flex-col max-h-[90vh]">
            {/* Modal Header */}
            <div className="p-5 border-b border-slate-100 flex items-center justify-between bg-gradient-to-r from-slate-900 via-indigo-950 to-slate-900 text-white shrink-0">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-2xl bg-indigo-500/20 border border-indigo-400/30 flex items-center justify-center text-indigo-300">
                  <Wallet size={22} />
                </div>
                <div>
                  <h2 className="text-lg font-black tracking-tight text-white flex items-center gap-2">
                    Vendor Wallet Management
                  </h2>
                  <p className="text-xs text-indigo-200/80 font-bold">
                    {walletVendor.company || walletVendor.name} &bull; {walletVendor.email}
                  </p>
                </div>
              </div>
              <button
                onClick={() => setShowWalletModal(false)}
                className="text-slate-400 hover:text-white p-2 rounded-xl hover:bg-white/10 transition-colors"
              >
                <X size={20} />
              </button>
            </div>

            <div className="p-6 overflow-y-auto flex-1 space-y-6">
              {/* Balance Summary Card */}
              <div className="bg-gradient-to-br from-indigo-50 via-blue-50 to-slate-50 border border-indigo-100 rounded-2xl p-5 flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
                <div>
                  <span className="text-[10px] font-black text-indigo-600 uppercase tracking-widest block">Current Wallet Balance</span>
                  <div className="text-3xl font-black text-slate-900 flex items-center mt-1">
                    <IndianRupee className="w-6 h-6 mr-0.5 text-indigo-600" />
                    {parseFloat(walletBalance || 0).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                  </div>
                  <span className="text-xs font-semibold text-slate-500 mt-1 block">
                    Available for plan upgrades, inquiry leads & credit settlements
                  </span>
                </div>

                <div className="flex items-center gap-2 bg-white px-3.5 py-2 rounded-xl border border-indigo-100 shadow-sm text-xs font-bold text-slate-700">
                  <Building size={14} className="text-indigo-600" />
                  <span>{walletVendor.company || 'Individual Vendor'}</span>
                </div>
              </div>

              {/* Action Form */}
              <form onSubmit={handleWalletSubmit} className="bg-white border border-slate-200 rounded-2xl p-5 space-y-4 shadow-sm">
                <div className="flex items-center justify-between">
                  <h3 className="text-xs font-black uppercase tracking-wider text-slate-700">
                    Add / Deduct Funds (With Mandatory Reason)
                  </h3>
                  <span className="text-[11px] font-bold text-slate-400">
                    Reason will be visible in vendor's wallet ledger
                  </span>
                </div>

                {/* Segmented Action Selector */}
                <div className="grid grid-cols-2 gap-2 bg-slate-100 p-1.5 rounded-xl">
                  <button
                    type="button"
                    onClick={() => { setWalletAction('Credit'); setWalletError(''); }}
                    className={`py-2.5 rounded-lg text-xs font-black flex items-center justify-center gap-2 transition-all ${
                      walletAction === 'Credit'
                        ? 'bg-emerald-600 text-white shadow-md shadow-emerald-600/20'
                        : 'text-slate-600 hover:text-slate-900 font-bold'
                    }`}
                  >
                    <ArrowUpRight size={16} />
                    + Add Money (Credit)
                  </button>
                  <button
                    type="button"
                    onClick={() => { setWalletAction('Debit'); setWalletError(''); }}
                    className={`py-2.5 rounded-lg text-xs font-black flex items-center justify-center gap-2 transition-all ${
                      walletAction === 'Debit'
                        ? 'bg-rose-600 text-white shadow-md shadow-rose-600/20'
                        : 'text-slate-600 hover:text-slate-900 font-bold'
                    }`}
                  >
                    <ArrowDownRight size={16} />
                    - Deduct Money (Debit)
                  </button>
                </div>

                {/* Amount Input */}
                <div>
                  <label className="block text-[11px] font-black uppercase tracking-wider text-slate-600 mb-1.5">
                    Amount (₹) *
                  </label>
                  <div className="relative">
                    <span className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400 font-bold text-base">₹</span>
                    <input
                      type="number"
                      min="1"
                      step="any"
                      required
                      placeholder="Enter amount (e.g. 5000)"
                      value={walletAmount}
                      onChange={(e) => { setWalletAmount(e.target.value); setWalletError(''); }}
                      className="w-full bg-slate-50 border border-slate-200 rounded-xl pl-9 pr-4 py-2.5 text-sm font-black text-slate-800 focus:outline-none focus:border-indigo-600 focus:ring-1 focus:ring-indigo-600 transition-all"
                    />
                  </div>

                  {/* Preset Amount Chips */}
                  <div className="flex flex-wrap gap-1.5 mt-2">
                    {[500, 1000, 2000, 5000, 10000, 25000, 50000].map((amt) => (
                      <button
                        key={amt}
                        type="button"
                        onClick={() => setWalletAmount(amt.toString())}
                        className="px-2.5 py-1 bg-slate-100 hover:bg-indigo-50 hover:text-indigo-600 text-slate-600 rounded-lg text-[10px] font-bold transition-colors border border-slate-200/60"
                      >
                        +₹{amt.toLocaleString('en-IN')}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Reason / Description Input (MANDATORY) */}
                <div>
                  <label className="block text-[11px] font-black uppercase tracking-wider text-slate-600 mb-1.5">
                    Reason / Description (Mandatory) *
                  </label>
                  <textarea
                    required
                    rows="2"
                    placeholder="Enter explicit reason for adding/deducting money (visible to vendor)..."
                    value={walletReason}
                    onChange={(e) => { setWalletReason(e.target.value); setWalletError(''); }}
                    className="w-full bg-slate-50 border border-slate-200 rounded-xl px-4 py-2.5 text-xs font-bold text-slate-800 focus:outline-none focus:border-indigo-600 focus:ring-1 focus:ring-indigo-600 transition-all resize-none"
                  />

                  {/* Quick Reason Suggestions */}
                  <div className="flex flex-wrap gap-1.5 mt-1.5">
                    <span className="text-[10px] font-bold text-slate-400 self-center">Presets:</span>
                    {[
                      'Manual Wallet Recharge',
                      'Security Deposit Refund',
                      'Promotional / Referral Bonus',
                      'Invoice Payment Settlement Adjustment',
                      'Penalty Deduction',
                      'Lead Processing Fee Refund',
                      'Account Balance Correction'
                    ].map((reasonText) => (
                      <button
                        key={reasonText}
                        type="button"
                        onClick={() => setWalletReason(reasonText)}
                        className="px-2 py-0.5 bg-slate-50 hover:bg-slate-200 text-slate-600 rounded-md text-[9px] font-semibold transition-colors border border-slate-200"
                      >
                        {reasonText}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Preview Calculation */}
                {walletAmount && parseFloat(walletAmount) > 0 && (
                  <div className="p-3 bg-slate-50 rounded-xl border border-slate-200/80 flex justify-between items-center text-xs font-bold">
                    <span className="text-slate-500">Calculated New Balance:</span>
                    <span className={`font-black ${walletAction === 'Credit' ? 'text-emerald-700' : 'text-slate-800'}`}>
                      ₹{(walletAction === 'Credit'
                        ? (parseFloat(walletBalance || 0) + parseFloat(walletAmount || 0))
                        : Math.max(0, parseFloat(walletBalance || 0) - parseFloat(walletAmount || 0))
                      ).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                    </span>
                  </div>
                )}

                {/* Alerts */}
                {walletError && (
                  <div className="p-3 bg-rose-50 border border-rose-200 text-rose-700 rounded-xl text-xs font-bold flex items-center gap-2">
                    <AlertCircle size={16} className="shrink-0" />
                    <span>{walletError}</span>
                  </div>
                )}

                {walletSuccess && (
                  <div className="p-3 bg-emerald-50 border border-emerald-200 text-emerald-700 rounded-xl text-xs font-bold flex items-center gap-2">
                    <CheckCircle2 size={16} className="shrink-0" />
                    <span>{walletSuccess}</span>
                  </div>
                )}

                {/* Submit Button */}
                <button
                  type="submit"
                  disabled={submittingWallet}
                  className={`w-full py-3 rounded-xl text-xs font-black text-white shadow-md transition-all flex items-center justify-center gap-2 disabled:opacity-50 cursor-pointer ${
                    walletAction === 'Credit'
                      ? 'bg-emerald-600 hover:bg-emerald-700 shadow-emerald-600/20'
                      : 'bg-rose-600 hover:bg-rose-700 shadow-rose-600/20'
                  }`}
                >
                  {submittingWallet ? (
                    <Loader2 size={16} className="animate-spin" />
                  ) : walletAction === 'Credit' ? (
                    <ArrowUpRight size={16} />
                  ) : (
                    <ArrowDownRight size={16} />
                  )}
                  {walletAction === 'Credit'
                    ? `Credit ₹${walletAmount ? parseFloat(walletAmount).toLocaleString('en-IN') : '0'} to Wallet`
                    : `Deduct ₹${walletAmount ? parseFloat(walletAmount).toLocaleString('en-IN') : '0'} from Wallet`}
                </button>
              </form>

              {/* Vendor Wallet History */}
              <div className="border border-slate-200 rounded-2xl overflow-hidden bg-white">
                <div className="p-4 bg-slate-50 border-b border-slate-200 flex justify-between items-center">
                  <div className="flex items-center gap-2">
                    <Clock size={16} className="text-slate-500" />
                    <h4 className="text-xs font-black uppercase tracking-wider text-slate-700">
                      Recent Wallet Transactions ({walletTransactions.length})
                    </h4>
                  </div>
                  <span className="text-[10px] font-bold text-slate-400">Live vendor statement</span>
                </div>

                {loadingWallet ? (
                  <div className="py-8 text-center text-slate-400 font-bold text-xs flex items-center justify-center gap-2">
                    <Loader2 size={16} className="animate-spin" />
                    <span>Loading transactions...</span>
                  </div>
                ) : walletTransactions.length === 0 ? (
                  <div className="py-8 text-center text-slate-400 font-bold text-xs">
                    No transactions recorded for this vendor yet.
                  </div>
                ) : (
                  <div className="max-h-60 overflow-y-auto divide-y divide-slate-100">
                    {walletTransactions.map((txn) => (
                      <div key={txn._id} className="p-3.5 hover:bg-slate-50/60 transition-colors flex items-start justify-between gap-3 text-xs">
                        <div className="flex-1">
                          <div className="flex items-center gap-2 mb-1">
                            <span className={`px-2 py-0.5 rounded text-[9px] font-black uppercase tracking-wider ${
                              txn.type === 'Credit'
                                ? 'bg-emerald-100 text-emerald-800'
                                : 'bg-rose-100 text-rose-800'
                            }`}>
                              {txn.type}
                            </span>
                            <span className="text-[10px] font-bold text-slate-400">
                              {new Date(txn.createdAt).toLocaleString()}
                            </span>
                          </div>
                          <p className="font-bold text-slate-700 text-xs">
                            {txn.description}
                          </p>
                        </div>
                        <div className="text-right shrink-0">
                          <span className={`font-black text-sm block ${
                            txn.type === 'Credit' ? 'text-emerald-600' : 'text-rose-600'
                          }`}>
                            {txn.type === 'Credit' ? '+' : '-'} ₹{parseFloat(txn.amount || 0).toLocaleString('en-IN', { minimumFractionDigits: 2 })}
                          </span>
                          {txn.balanceAfter !== undefined && (
                            <span className="text-[10px] font-semibold text-slate-400 block">
                              Bal: ₹{parseFloat(txn.balanceAfter || 0).toLocaleString('en-IN')}
                            </span>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default VendorManagement;
