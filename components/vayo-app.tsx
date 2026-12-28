"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { FormEvent, PointerEvent as ReactPointerEvent } from "react";
import type { User } from "@supabase/supabase-js";
import type { Tables } from "@/types/database";
import Link from "next/link";
import {
  ArrowRight, ArrowUpRight, Bell, CalendarClock, CarFront, ChevronDown, MessageCircle, Bookmark, MapPin, Trash2,
  CheckCircle2, Clock3, KeyRound, Loader2, Menu,
  Navigation, ShieldCheck, Users, Wallet, X,
  ClipboardList, AlertCircle, Phone, Mail, FileText, BarChart3, TrendingUp, Percent
} from "lucide-react";
import { createSupabaseBrowserClient } from "@/lib/supabase/client";

type Role = "customer" | "driver" | "admin";
type View = "home" | "bookings" | "tracking" | "driver" | "admin";
type ServiceType = "one_way" | "hourly" | "full_day";
type GuestBookingProgress = { id: string; service_type: ServiceType; pickup: string; destination: string | null; scheduled_at: string | null; duration_hours: number | null; status: string; quoted_fare: number | null; created_at: string; driver_name: string | null; driver_phone: string | null; tracking_token: string; review_submitted: boolean };
type Profile = Pick<Tables<"profiles">, "id" | "full_name" | "phone"> & { role: Role };

type Booking = Omit<Tables<"bookings">, "service_type" | "customer_id"> & {
  customer_id: string | null;
  guest_name: string | null;
  guest_phone: string | null;
  service_type: ServiceType;
  customer: Pick<Tables<"profiles">, "full_name" | "phone">[];
  assigned_driver: Pick<Tables<"profiles">, "full_name" | "phone">[];
  pending_driver_id: string | null;
};
type DriverApplication = Tables<"driver_applications">;
type DriverProfile = Pick<Tables<"profiles">, "id" | "full_name" | "phone">;
type DriverDirectoryEntry = { user_id: string; full_name: string | null; phone: string | null; photo_url: string | null; experience_years: number; bio: string | null; rating: number; review_count: number; verified: boolean };
type PublicStats = { completed_trips: number; registered_drivers: number; customers_served: number };
type CustomerReview = { id: string; booking_id: string; rating: number; review_text: string; created_at: string };
type SupportRequest = Tables<"support_requests">;
type SavedLocation = { id: string; user_id: string; label: string; address: string; created_at: string };
type AppNotification = { id: string; user_id: string; booking_id: string | null; type: string; title: string; message: string; read_at: string | null; created_at: string };
type PricingSettings = { id: boolean; one_way_base_fare: number; per_km_rate: number; hourly_rate: number; full_day_rate: number; minimum_fare: number; updated_at?: string };
type AdminAnalytics = { days: number; summary: { total_bookings: number; completed_bookings: number; cancelled_bookings: number; active_bookings: number; unique_customers: number; completed_fare_value: number; average_completed_fare: number }; daily: { day: string; bookings: number; completed: number }[]; services: { service_type: string; bookings: number; completed: number; fare_value: number }[]; drivers: { driver_id: string; driver_name: string; assigned_trips: number; completed_trips: number; fare_value: number }[] };

const services: { id: ServiceType; title: string; description: string }[] = [
  { id: "one_way", title: "Per km", description: "Driver service charged by distance at ₹10 per km." },
  { id: "hourly", title: "Hourly", description: "Keep a driver with you for as long as you need." },
  { id: "full_day", title: "Per day", description: "A dedicated driver at ₹2,000 per day." },
];

const bookingStages = ["requested", "quoted", "confirmed", "assigned", "driver_on_way", "in_progress", "completed"];
const bookingStageLabels: Record<string, string> = {
  requested: "Booking received", quoted: "Fare shared", confirmed: "Booking confirmed",
  assigned: "Driver assigned", driver_on_way: "Driver on the way",
  in_progress: "Trip started", completed: "Trip completed",
  declined: "Booking declined", cancelled: "Booking cancelled",
};
const prettyStatus = (status: string) => bookingStageLabels[status] ?? status.replaceAll("_", " ");
const BookingProgress = ({ status }: { status: string }) => {
  const current = bookingStages.indexOf(status);
  if (current < 0) return null;
  return <div className="vayo-booking-progress" aria-label={bookingStageLabels[status] + " — booking progress"}>
    {bookingStages.map((stage, index) => <div key={stage} className={index <= current ? "vayo-booking-progress-step done" : "vayo-booking-progress-step"}>
      <span>{index < current ? "✓" : index + 1}</span><small>{bookingStageLabels[stage]}</small>
    </div>)}
  </div>;
};
const rupees = (value: number) => new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR", maximumFractionDigits: 0 }).format(value);
const formatDateTime = (value: string | null, fallback: string) => {
  if (!value) return fallback;
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return fallback;
  return new Intl.DateTimeFormat("en-IN", {
    timeZone: "Asia/Kolkata",
    dateStyle: "medium",
    timeStyle: "short",
  }).format(date);
};
const formatDate = (value: string | null, fallback: string) => {
  if (!value) return fallback;
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return fallback;
  return new Intl.DateTimeFormat("en-IN", {
    timeZone: "Asia/Kolkata",
    dateStyle: "medium",
  }).format(date);
};
const formatTime = (value: string | null, fallback: string) => {
  if (!value) return fallback;
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return fallback;
  return new Intl.DateTimeFormat("en-IN", {
    timeZone: "Asia/Kolkata",
    timeStyle: "short",
  }).format(date);
};

function AnimatedMetric({ value }: { value: number }) {
  const [display, setDisplay] = useState(0);
  useEffect(() => {
    let frame = 0;
    let start = 0;
    const duration = 1150;
    const animate = (timestamp: number) => {
      if (!start) start = timestamp;
      const progress = Math.min(1, (timestamp - start) / duration);
      const eased = 1 - Math.pow(1 - progress, 3);
      setDisplay(Math.round(value * eased));
      if (progress < 1) frame = window.requestAnimationFrame(animate);
    };
    frame = window.requestAnimationFrame(animate);
    return () => window.cancelAnimationFrame(frame);
  }, [value]);
  return <>{display.toLocaleString("en-IN")}</>;
}

export default function PovaaApp() {
  const supabase = useMemo(() => createSupabaseBrowserClient(), []);
  const configured = Boolean(supabase);
  const [user, setUser] = useState<User | null>(null);
  const [profile, setProfile] = useState<Profile | null>(null);
  const [view, setView] = useState<View>("home");
  const [menuOpen, setMenuOpen] = useState(false);
  const [desktopMenuOpen, setDesktopMenuOpen] = useState<"services" | "resources" | "pricing" | null>(null);
  const [mobileExpanded, setMobileExpanded] = useState<"services" | "resources" | "pricing" | null>(null);
  const [authOpen, setAuthOpen] = useState(false);
  const [username, setUsername] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [authMode, setAuthMode] = useState<"signin" | "signup">("signin");
  const [authBusy, setAuthBusy] = useState(false);
  const [authMessage, setAuthMessage] = useState("");
  const [authError, setAuthError] = useState("");
  const [service, setService] = useState<ServiceType>("one_way");
  const [customerName, setCustomerName] = useState("");
  const [customerPhone, setCustomerPhone] = useState("");
  const [pickup, setPickup] = useState("");
  const [destination, setDestination] = useState("");
  const [scheduledAt, setScheduledAt] = useState("");
  const [durationHours, setDurationHours] = useState("2");
  const [durationDays, setDurationDays] = useState("1");
  const [bookingBusy, setBookingBusy] = useState(false);
  const [pricingSettings, setPricingSettings] = useState<PricingSettings | null>(null);
  const [pricingDraft, setPricingDraft] = useState({ one_way_base_fare: "0", per_km_rate: "10", hourly_rate: "0", full_day_rate: "0", minimum_fare: "0" });
  const [pricingBusy, setPricingBusy] = useState(false);
  const [estimateDistance, setEstimateDistance] = useState("20");
  const [bookings, setBookings] = useState<Booking[]>([]);
  const [guestTrackingTokens, setGuestTrackingTokens] = useState<string[]>([]);
  const [guestBookings, setGuestBookings] = useState<GuestBookingProgress[]>([]);
  const [guestBookingsLoading, setGuestBookingsLoading] = useState(false);
  const [guestReviewDrafts, setGuestReviewDrafts] = useState<Record<string, { rating: number; text: string }>>({});
  const [loadingBookings, setLoadingBookings] = useState(false);
  const bookingsRequestRef = useRef(0);
  const [notice, setNotice] = useState("");
  const [notifications, setNotifications] = useState<AppNotification[]>([]);
  const [notificationsOpen, setNotificationsOpen] = useState(false);
  const [appName, setAppName] = useState("");
  const [licenseNumber, setLicenseNumber] = useState("");
  const [applicationBusy, setApplicationBusy] = useState(false);
  const [application, setApplication] = useState<DriverApplication | null>(null);
  const [applications, setApplications] = useState<DriverApplication[]>([]);
  const [drivers, setDrivers] = useState<DriverProfile[]>([]);
  const [quoteDrafts, setQuoteDrafts] = useState<Record<string, string>>({});
  const [assignDrafts, setAssignDrafts] = useState<Record<string, string>>({});
  const [adminBusyId, setAdminBusyId] = useState("");
  const [adminBookingSearch, setAdminBookingSearch] = useState("");
  const [adminBookingStatus, setAdminBookingStatus] = useState("all");
  const [adminBookingService, setAdminBookingService] = useState("all");
  const [publicStats, setPublicStats] = useState<PublicStats | null>(null);
  const [customerReviews, setCustomerReviews] = useState<CustomerReview[]>([]);
  const [activeReviewIndex, setActiveReviewIndex] = useState(0);
  const [reviewRating, setReviewRating] = useState(5);
  const [reviewText, setReviewText] = useState("");
  const [reviewBookingId, setReviewBookingId] = useState("");
  const [reviewBusy, setReviewBusy] = useState(false);
  const [supportRequests, setSupportRequests] = useState<SupportRequest[]>([]);
  const [supportType, setSupportType] = useState<"support" | "issue" | "cancellation">("support");
  const [supportBookingId, setSupportBookingId] = useState("");
  const [supportSubject, setSupportSubject] = useState("");
  const [supportMessage, setSupportMessage] = useState("");
  const [supportReason, setSupportReason] = useState("");
  const [supportBusy, setSupportBusy] = useState(false);
  const [supportNotes, setSupportNotes] = useState<Record<string, string>>({});
  const [selectedReceipt, setSelectedReceipt] = useState<Booking | null>(null);
  const [savedLocations, setSavedLocations] = useState<SavedLocation[]>([]);
  const [savedLocationLabel, setSavedLocationLabel] = useState("Home");
  const [savedLocationAddress, setSavedLocationAddress] = useState("");
  const [savedLocationBusy, setSavedLocationBusy] = useState(false);
  const [analyticsDays, setAnalyticsDays] = useState(30);
  const [analytics, setAnalytics] = useState<AdminAnalytics | null>(null);
  const [analyticsLoading, setAnalyticsLoading] = useState(false);
  const [analyticsError, setAnalyticsError] = useState("");
  const [driverDirectory, setDriverDirectory] = useState<DriverDirectoryEntry[]>([]);
  const [driverPhotoUrl, setDriverPhotoUrl] = useState("");
  const [driverPhotoFile, setDriverPhotoFile] = useState<File | null>(null);
  const [driverPhotoPreview, setDriverPhotoPreview] = useState("");
  const [driverExperience, setDriverExperience] = useState("0");

  useEffect(() => {
    if (customerReviews.length < 2) {
      setActiveReviewIndex(0);
      return;
    }
    const interval = window.setInterval(() => {
      setActiveReviewIndex((current) => (current + 1) % customerReviews.length);
    }, 5000);
    return () => window.clearInterval(interval);
  }, [customerReviews.length]);
  const [driverBio, setDriverBio] = useState("");
  const [driverProfileBusy, setDriverProfileBusy] = useState(false);
  const [driverTripFilter, setDriverTripFilter] = useState("active");

  useEffect(() => {
    if (!selectedReceipt) return;
    const handleAfterPrint = () => setSelectedReceipt(null);
    window.addEventListener("afterprint", handleAfterPrint);
    const timer = window.setTimeout(() => window.print(), 180);
    return () => { window.clearTimeout(timer); window.removeEventListener("afterprint", handleAfterPrint); };
  }, [selectedReceipt]);

  useEffect(() => {
    if (!menuOpen && !desktopMenuOpen) return;
    const previousOverflow = document.body.style.overflow;
    if (menuOpen) document.body.style.overflow = "hidden";
    const handleEscape = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setMenuOpen(false);
        setDesktopMenuOpen(null);
      }
    };
    window.addEventListener("keydown", handleEscape);
    return () => {
      document.body.style.overflow = previousOverflow;
      window.removeEventListener("keydown", handleEscape);
    };
  }, [menuOpen, desktopMenuOpen]);

  useEffect(() => {
    const appRoot = document.querySelector(".app-shell");
    if (!appRoot) return;

    appRoot.classList.add("motion-ready");

    const revealTargets = appRoot.querySelectorAll<HTMLElement>([
      ".pricing-heading",
      ".pricing-card",
      ".section-head",
      ".service-card",
      ".booking-panel",
      ".help-heading",
      ".help-card",
      ".footer-brand-block",
      ".footer-column",
      ".footer-contact",
      ".footer-presence",
      ".footer-bottom",
      ".page-heading",
      ".stat-card",
      ".data-panel",
      ".application-card"
    ].join(", "));

    if (!("IntersectionObserver" in window)) {
      revealTargets.forEach((element) => element.classList.add("is-visible"));
      return;
    }

    let lastScrollY = window.scrollY;
    let scrollDirection: "down" | "up" = "down";

    const handleScrollDirection = () => {
      const currentScrollY = window.scrollY;
      if (Math.abs(currentScrollY - lastScrollY) > 2) {
        scrollDirection = currentScrollY > lastScrollY ? "down" : "up";
        lastScrollY = currentScrollY;
      }
    };

    window.addEventListener("scroll", handleScrollDirection, { passive: true });

    const observer = new IntersectionObserver((entries) => {
      entries.forEach((entry) => {
        const element = entry.target as HTMLElement;

        // Reveal as the visitor moves down into a section.
        if (entry.isIntersecting && scrollDirection === "down") {
          element.classList.add("is-visible");
        }

        // Hide it again when scrolling back up past its lower edge.
        if (!entry.isIntersecting && scrollDirection === "up") {
          element.classList.remove("is-visible");
        }
      });
    }, {
      threshold: 0.12,
      rootMargin: "0px 0px -36px 0px",
    });

    revealTargets.forEach((element) => {
      element.classList.add("reveal-on-scroll");
      observer.observe(element);
    });

    return () => {
      observer.disconnect();
      window.removeEventListener("scroll", handleScrollDirection);
    };
  }, [view, authOpen, menuOpen]);

  const hydrateAccount = useCallback(async (currentUser: User) => {
    if (!supabase) return;
    setUser(currentUser);
    const { data } = await supabase.from("profiles")
      .select("id,full_name,phone,role").eq("id", currentUser.id).maybeSingle();
    const nextProfile = (data as Profile | null) ?? {
      id: currentUser.id, full_name: null, phone: currentUser.phone ?? null, role: "customer" as Role,
    };
    setProfile(nextProfile);
    setCustomerName(nextProfile.full_name ?? (typeof currentUser.user_metadata?.full_name === "string" ? currentUser.user_metadata.full_name : ""));
    setCustomerPhone(nextProfile.phone ?? currentUser.phone ?? "");
    // Keep the public home page as the default on load and token refresh.
    // Users open Driver desk or Admin explicitly from the navigation.
  }, [supabase]);

  useEffect(() => {
    try { const saved = window.localStorage.getItem("vayo_guest_booking_tokens_v1"); if (saved) { const parsed: unknown = JSON.parse(saved); if (Array.isArray(parsed)) setGuestTrackingTokens(parsed.filter((v): v is string => typeof v === "string" && v.length >= 40 && v.length <= 200).slice(0, 50)); } } catch { /* Ignore unavailable or invalid local storage. */ }
  }, []);

  useEffect(() => {
    if (!supabase || guestTrackingTokens.length === 0) { setGuestBookings([]); return; }
    let active = true;
    const load = async () => { setGuestBookingsLoading(true); const { data, error } = await supabase.rpc("get_guest_booking_progress", { p_tracking_tokens: guestTrackingTokens }); if (!active) return; if (!error) setGuestBookings((data ?? []) as GuestBookingProgress[]); setGuestBookingsLoading(false); };
    void load();
    const timer = window.setInterval(() => { void load(); }, 5000);
    return () => { active = false; window.clearInterval(timer); };
  }, [supabase, guestTrackingTokens]);

  useEffect(() => {
    if (!supabase) return;
    let active = true;
    supabase.from("vayo_public_reviews").select("id,booking_id,rating,review_text,created_at").order("created_at", { ascending: false }).limit(6)
      .then(({ data, error }: { data: CustomerReview[] | null; error: unknown }) => { if (active && !error) setCustomerReviews(data ?? []); });
    return () => { active = false; };
  }, [supabase]);

  useEffect(() => {
    if (!supabase || !user) { setNotifications([]); return; }
    let active = true;
    const client = supabase;
    const loadNotifications = async () => {
      const { data, error } = await client.from("notifications").select("*").eq("user_id", user.id).order("created_at", { ascending: false }).limit(30);
      if (active && !error) setNotifications((data ?? []) as AppNotification[]);
    };
    void loadNotifications();
    const channel = client.channel("vayo-notifications-" + user.id)
      .on("postgres_changes", { event: "INSERT", schema: "public", table: "notifications", filter: "user_id=eq." + user.id }, (payload) => {
        if (active) setNotifications((current) => [(payload.new as unknown as AppNotification), ...current].slice(0, 30));
      })
      .subscribe();
    return () => { active = false; void client.removeChannel(channel); };
  }, [supabase, user]);

  const unreadNotifications = notifications.filter((item) => !item.read_at).length;

  async function markNotificationRead(item: AppNotification) {
    if (!supabase || !user) return;
    if (!item.read_at) {
      const readAt = new Date().toISOString();
      setNotifications((current) => current.map((entry) => entry.id === item.id ? { ...entry, read_at: readAt } : entry));
      await supabase.from("notifications").update({ read_at: readAt }).eq("id", item.id).eq("user_id", user.id);
    }
    setNotificationsOpen(false);
    if (item.booking_id) go("bookings");
  }

  async function markAllNotificationsRead() {
    if (!supabase || !user || unreadNotifications === 0) return;
    const readAt = new Date().toISOString();
    setNotifications((current) => current.map((item) => item.read_at ? item : { ...item, read_at: readAt }));
    await supabase.from("notifications").update({ read_at: readAt }).eq("user_id", user.id).is("read_at", null);
  }

  async function submitSupportRequest(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!supabase || !user) return;
    if (supportType === "cancellation" && !supportBookingId) { setNotice("Select the booking you want to cancel."); return; }
    setSupportBusy(true);
    const { error } = await supabase.from("support_requests").insert({
      customer_id: user.id,
      booking_id: supportBookingId || null,
      request_type: supportType,
      subject: supportSubject.trim(),
      message: supportMessage.trim(),
      reason: supportType === "cancellation" ? supportReason : null,
    });
    setSupportBusy(false);
    if (error) setNotice(error.message);
    else {
      setNotice(supportType === "cancellation" ? "Cancellation request sent. Your booking remains active until POVAA reviews it." : "Your support request has been sent to POVAA.");
      setSupportType("support"); setSupportBookingId(""); setSupportSubject(""); setSupportMessage(""); setSupportReason("");
      await refreshSupportRequests();
    }
  }

  async function updateSupportRequest(requestId: string, status: "open" | "in_review" | "resolved" | "rejected") {
    if (!supabase || profile?.role !== "admin") return;
    setAdminBusyId(requestId);
    const { error } = await supabase.rpc("admin_update_support_request", {
      p_request_id: requestId, p_status: status, p_admin_note: supportNotes[requestId] ?? null,
    });
    setAdminBusyId("");
    if (error) setNotice(error.message);
    else { setNotice(status === "resolved" ? "Support request resolved." : "Support request updated."); await Promise.all([refreshSupportRequests(), refreshBookings()]); }
  }

  async function submitCustomerReview(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!supabase || !user || !reviewBookingId) return;
    const cleanReview = reviewText.trim();
    if (cleanReview.length < 8 || cleanReview.length > 600) { setNotice("Please write between 8 and 600 characters."); return; }
    setReviewBusy(true);
    const { error } = await supabase.from("customer_reviews").insert({ booking_id: reviewBookingId, customer_id: user.id, rating: reviewRating, review_text: cleanReview });
    setReviewBusy(false);
    if (error) setNotice(error.code === "23505" ? "You have already reviewed this completed trip." : error.message);
    else { setNotice("Thank you! Your verified trip review is now visible on POVAA."); setReviewText(""); setReviewBookingId(""); setReviewRating(5); const { data } = await supabase.from("vayo_public_reviews").select("id,booking_id,rating,review_text,created_at").order("created_at", { ascending: false }).limit(6); setCustomerReviews(data ?? []); }
  }

  useEffect(() => {
    if (!supabase) return;
    let active = true;
    supabase.rpc("get_public_vayo_stats").then(({ data, error }) => {
      if (!active || error || !data?.[0]) return;
      setPublicStats({
        completed_trips: Number(data[0].completed_trips ?? 0),
        registered_drivers: Number(data[0].registered_drivers ?? 0),
        customers_served: Number(data[0].customers_served ?? 0),
      });
    });
    return () => { active = false; };
  }, [supabase]);

  useEffect(() => {
    if (!supabase) return;
    let active = true;
    supabase.auth.getSession().then(({ data }) => {
      if (active && data.session?.user) void hydrateAccount(data.session.user);
    });
    const { data: listener } = supabase.auth.onAuthStateChange((_event, session) => {
      if (!active) return;
      if (session?.user) void hydrateAccount(session.user);
      else { bookingsRequestRef.current += 1; setLoadingBookings(false); setUser(null); setProfile(null); setBookings([]); setApplication(null); setView("home"); }
    });
    return () => { active = false; listener.subscription.unsubscribe(); };
  }, [supabase, hydrateAccount]);

  useEffect(() => {
    if (!supabase || !user || view !== "bookings") return;
    let active = true;
    supabase.from("vayo_driver_directory").select("user_id,full_name,phone,photo_url,experience_years,bio,rating,review_count,verified").order("full_name")
      .then(({ data, error }) => { if (active && !error) setDriverDirectory((data ?? []) as DriverDirectoryEntry[]); });
    return () => { active = false; };
  }, [supabase, user, view]);

  useEffect(() => {
    if (!supabase || !user || profile?.role !== "driver") return;
    supabase.from("driver_profiles").select("photo_url,experience_years,bio").eq("user_id", user.id).maybeSingle()
      .then(({ data }) => { setDriverPhotoUrl(data?.photo_url ?? ""); setDriverExperience(String(data?.experience_years ?? 0)); setDriverBio(data?.bio ?? ""); });
  }, [supabase, user, profile?.role]);

  async function saveDriverProfile(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!supabase || !user || profile?.role !== "driver") return;
    setDriverProfileBusy(true);
    let photoUrl = driverPhotoUrl.trim() || null;
    if (driverPhotoFile) {
      const extension = driverPhotoFile.name.split(".").pop()?.toLowerCase() || "jpg";
      const safeExtension = ["jpg","jpeg","png","webp"].includes(extension) ? extension : "jpg";
      const filePath = user.id + "/profile-" + Date.now() + "." + safeExtension;
      const { error: uploadError } = await supabase.storage.from("driver-photos").upload(filePath, driverPhotoFile, { cacheControl: "3600", contentType: driverPhotoFile.type, upsert: false });
      if (uploadError) { setDriverProfileBusy(false); setNotice("Photo upload failed: " + uploadError.message); return; }
      const { data } = supabase.storage.from("driver-photos").getPublicUrl(filePath);
      photoUrl = data.publicUrl;
    }
    const { error } = await supabase.from("driver_profiles").upsert({
      user_id: user.id, photo_url: photoUrl,
      experience_years: Math.max(0, Math.min(60, Number(driverExperience) || 0)),
      bio: driverBio.trim() || null, updated_at: new Date().toISOString(),
    });
    setDriverProfileBusy(false);
    if (!error) { setDriverPhotoUrl(photoUrl || ""); setDriverPhotoFile(null); setDriverPhotoPreview(""); }
    setNotice(error ? error.message : "Your driver profile has been updated.");
  }

  useEffect(() => {
    if (!supabase) return;
    supabase.from("vayo_pricing_settings").select("*").eq("id", true).maybeSingle().then(({ data }) => {
      if (!data) return;
      const settings = data as PricingSettings;
      setPricingSettings(settings);
      setPricingDraft({ one_way_base_fare: String(settings.one_way_base_fare), per_km_rate: String(settings.per_km_rate), hourly_rate: String(settings.hourly_rate), full_day_rate: String(settings.full_day_rate), minimum_fare: String(settings.minimum_fare) });
    });
  }, [supabase]);

  const pricingConfigured = Boolean(pricingSettings && (
    service === "one_way" ? pricingSettings.per_km_rate > 0 :
    service === "hourly" ? pricingSettings.hourly_rate > 0 :
    pricingSettings.full_day_rate > 0
  ));
  const estimatedFare = useMemo(() => {
    if (!pricingConfigured || !pricingSettings) return null;
    const distance = Math.max(0, Number(estimateDistance) || 0);
    const raw = service === "one_way"
      ? Math.max(distance, 20) * pricingSettings.per_km_rate
      : service === "hourly"
        ? Number(durationHours) * pricingSettings.hourly_rate
        : Number(durationDays) * pricingSettings.full_day_rate;
    return Math.max(raw, pricingSettings.minimum_fare);
  }, [pricingConfigured, pricingSettings, service, estimateDistance, durationHours, durationDays]);

  async function savePricingSettings(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!supabase || profile?.role !== "admin") return;
    const values = Object.fromEntries(Object.entries(pricingDraft).map(([key, value]) => [key, Number(value)]));
    if (Object.values(values).some((value) => !Number.isFinite(value) || value < 0)) { setNotice("Enter valid non-negative pricing values."); return; }
    setPricingBusy(true);
    const { data, error } = await supabase.from("vayo_pricing_settings").upsert({ id: true, ...values, updated_at: new Date().toISOString() }).select("*").single();
    setPricingBusy(false);
    if (error) { setNotice(error.message); return; }
    setPricingSettings(data as PricingSettings);
    setNotice("Fare estimator pricing rules updated.");
  }

  const refreshSavedLocations = useCallback(async () => {
    if (!supabase || !user) { setSavedLocations([]); return; }
    const { data, error } = await supabase.from("saved_locations").select("id,user_id,label,address,created_at").eq("user_id", user.id).order("created_at", { ascending: false });
    if (!error) setSavedLocations((data ?? []) as SavedLocation[]);
  }, [supabase, user]);

  async function addSavedLocation(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!supabase || !user) return;
    const label = savedLocationLabel.trim(), address = savedLocationAddress.trim();
    if (!label || address.length < 2) return;
    if (savedLocations.length >= 20) { setNotice("You can save up to 20 locations."); return; }
    setSavedLocationBusy(true);
    const { error } = await supabase.from("saved_locations").insert({ user_id: user.id, label, address });
    setSavedLocationBusy(false);
    if (error) setNotice(error.message);
    else { setNotice("Location saved to your POVAA account."); setSavedLocationAddress(""); await refreshSavedLocations(); }
  }

  async function deleteSavedLocation(locationId: string) {
    if (!supabase || !user) return;
    const { error } = await supabase.from("saved_locations").delete().eq("id", locationId).eq("user_id", user.id);
    if (error) setNotice(error.message);
    else { setSavedLocations((current) => current.filter((location) => location.id !== locationId)); setNotice("Saved location removed."); }
  }

  const refreshBookings = useCallback(async () => {
    if (!supabase || !user) {
      setBookings([]);
      setLoadingBookings(false);
      return;
    }
    const requestId = ++bookingsRequestRef.current;
    const requestedUserId = user.id;
    setLoadingBookings(true);
    try {
      const { data, error } = await supabase.from("bookings")
        .select("id,customer_id,guest_name,guest_phone,driver_id,pending_driver_id,service_type,pickup,destination,scheduled_at,duration_hours,status,quoted_fare,fare_set_by,created_at,customer:profiles!bookings_customer_id_fkey(full_name,phone),assigned_driver:profiles!bookings_driver_id_fkey(full_name,phone)")
        .order("created_at", { ascending: false }).limit(100);
      if (requestId !== bookingsRequestRef.current) return;
      if (error) {
        setNotice(`Unable to load bookings: ${error.message}`);
      } else {
        setBookings((data ?? []) as Booking[]);
        setNotice((current) => current.startsWith("Unable to load bookings:") ? "" : current);
      }
    } catch (error) {
      if (requestId === bookingsRequestRef.current) {
        const message = error instanceof Error ? error.message : "A temporary connection problem occurred.";
        setNotice(`Unable to load bookings: ${message}`);
      }
    } finally {
      if (requestId === bookingsRequestRef.current) setLoadingBookings(false);
    }
  }, [supabase, user]);

  const refreshDriverData = useCallback(async () => {
    if (!supabase || !user) return;
    const { data } = await supabase.from("driver_applications")
      .select("id,user_id,full_name,license_number,status,created_at")
      .eq("user_id", user.id).order("created_at", { ascending: false }).limit(1).maybeSingle();
    setApplication((data as DriverApplication | null) ?? null);
  }, [supabase, user]);

  const refreshSupportRequests = useCallback(async () => {
    if (!supabase || !user) return;
    const { data, error } = await supabase.from("support_requests")
      .select("id,customer_id,booking_id,request_type,subject,message,reason,status,admin_note,created_at,updated_at")
      .order("created_at", { ascending: false }).limit(100);
    if (error) setNotice(error.message);
    else setSupportRequests((data ?? []) as SupportRequest[]);
  }, [supabase, user]);

  const refreshAdminData = useCallback(async () => {
    if (!supabase || profile?.role !== "admin") return;
    const [{ data: appData }, { data: driverData }, { data: supportData }] = await Promise.all([
      supabase.from("driver_applications").select("id,user_id,full_name,license_number,status,created_at").eq("status", "pending").order("created_at"),
      supabase.from("profiles").select("id,full_name,phone").eq("role", "driver").order("full_name"),
      supabase.from("support_requests").select("id,customer_id,booking_id,request_type,subject,message,reason,status,admin_note,created_at,updated_at").order("created_at", { ascending: false }).limit(100),
    ]);
    setApplications((appData ?? []) as DriverApplication[]);
    setDrivers((driverData ?? []) as DriverProfile[]);
    setSupportRequests((supportData ?? []) as SupportRequest[]);
  }, [supabase, profile?.role]);

  useEffect(() => {
    if (!user) return;
    void refreshBookings();
    if (profile?.role === "customer") { void refreshDriverData(); void refreshSavedLocations(); }
    if (profile?.role === "admin") void refreshAdminData();
  }, [user, profile?.role, refreshBookings, refreshDriverData, refreshAdminData, refreshSupportRequests, refreshSavedLocations]);

  useEffect(() => {
    if (!supabase || !user) return;
    let active = true;
    const client = supabase;
    const channel = client.channel("vayo-booking-updates-" + user.id)
      .on("postgres_changes", { event: "*", schema: "public", table: "bookings" }, () => {
        if (active) void refreshBookings();
      })
      .subscribe();
    return () => { active = false; void client.removeChannel(channel); };
  }, [supabase, user, refreshBookings]);

  const refreshAdminAnalytics = useCallback(async () => {
    if (!supabase || profile?.role !== "admin") return;
    setAnalyticsLoading(true); setAnalyticsError("");
    const { data, error } = await supabase.rpc("get_admin_analytics", { p_days: analyticsDays });
    setAnalyticsLoading(false);
    if (error) { setAnalyticsError(error.message); return; }
    setAnalytics(data as AdminAnalytics);
  }, [supabase, profile?.role, analyticsDays]);

  useEffect(() => {
    if (view === "admin" && profile?.role === "admin") void refreshAdminAnalytics();
  }, [view, profile?.role, refreshAdminAnalytics]);

  async function submitAuth(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setAuthError("");
    setAuthMessage("");

    if (!supabase) {
      setAuthError("Supabase is not connected yet. Add the project URL and publishable key to .env.local first.");
      return;
    }
    if (password.length < 8) {
      setAuthError("Use a password with at least 8 characters.");
      return;
    }
    if (authMode === "signup" && !username.trim()) {
      setAuthError("Enter a username or display name.");
      return;
    }

    setAuthBusy(true);
    if (authMode === "signup") {
      const { data, error } = await supabase.auth.signUp({
        email: email.trim().toLowerCase(),
        password,
        options: { data: { full_name: username.trim() } },
      });
      setAuthBusy(false);
      if (error) {
        setAuthError(error.message);
        return;
      }
      if (data.session && data.user) {
        await hydrateAccount(data.user);
        setAuthOpen(false);
        setPassword("");
        setAuthMessage("Your POVAA account is ready.");
      } else {
        setAuthMessage("Account created. Check your email for a confirmation link before signing in.");
      }
      return;
    }

    const { data, error } = await supabase.auth.signInWithPassword({
      email: email.trim().toLowerCase(),
      password,
    });
    setAuthBusy(false);
    if (error) {
      setAuthError(error.message);
      return;
    }
    if (data.user) await hydrateAccount(data.user);
    setAuthOpen(false);
    setPassword("");
    setAuthMessage("You're signed in.");
  }

  async function signOut() {
    if (supabase) await supabase.auth.signOut();
    setUser(null); setProfile(null); setBookings([]); setView("home");
  }

  async function submitBooking(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setNotice("");
    if (bookingBusy) return;
    if (!supabase) {
      setNotice("Booking service is temporarily unavailable. Please call POVAA at 9961441424.");
      return;
    }

    const normalizedPhone = customerPhone.replace(/[\s()-]/g, "");
    if (!customerName.trim() || !/^\+?[0-9]{10,15}$/.test(normalizedPhone)) {
      setNotice("Enter your full name and a valid phone number (10–15 digits, with country code if needed).");
      return;
    }
    if (!pickup.trim() || (service === "one_way" && !destination.trim())) {
      setNotice("Please enter your pickup and destination.");
      return;
    }
    if (scheduledAt && new Date(scheduledAt).getTime() < Date.now()) {
      setNotice("Choose a future date and time, or leave the field blank for the earliest available driver.");
      return;
    }

    setBookingBusy(true);
    try {
      // Generate a cryptographically secure device access token before creating the booking.
      const randomBytes = new Uint8Array(32);
      if (!window.crypto?.getRandomValues) {
        throw new Error("This browser does not support secure booking access. Please update your browser or call POVAA at 9961441424.");
      }
      window.crypto.getRandomValues(randomBytes);
      const trackingToken = Array.from(randomBytes, (byte) => byte.toString(16).padStart(2, "0")).join("");

      const { data: bookingId, error } = await supabase.rpc("create_guest_booking_with_tracking", {
        p_guest_name: customerName.trim(),
        p_guest_phone: normalizedPhone,
        p_service_type: service,
        p_pickup: pickup.trim(),
        p_destination: destination.trim() || null,
        p_scheduled_at: scheduledAt ? new Date(scheduledAt).toISOString() : null,
        p_duration_hours: service === "hourly" ? Number(durationHours) : service === "full_day" ? Number(durationDays) * 24 : null,
        p_tracking_token: trackingToken,
      });
      if (error) throw new Error(error.message || "We couldn't submit your request.");
      if (!bookingId) throw new Error("POVAA did not return a booking reference. Please try again.");

      const nextTokens = [trackingToken, ...guestTrackingTokens].slice(0, 50);
      let trackingSaved = false;
      try {
        window.localStorage.setItem("vayo_guest_booking_tokens_v1", JSON.stringify(nextTokens));
        trackingSaved = true;
      } catch {
        // Some mobile browsers and private modes block local storage. The booking itself is already saved.
      }
      setGuestTrackingTokens(nextTokens);

      const { data: progress, error: progressError } = await supabase.rpc("get_guest_booking_progress", { p_tracking_tokens: nextTokens });
      if (!progressError && progress) setGuestBookings(progress as GuestBookingProgress[]);
      else setGuestBookings((current) => current.some((item) => item.id === bookingId) ? current : [{
        id: String(bookingId), service_type: service, pickup: pickup.trim(),
        destination: destination.trim() || null, scheduled_at: scheduledAt ? new Date(scheduledAt).toISOString() : null,
        duration_hours: service === "hourly" ? Number(durationHours) : service === "full_day" ? Number(durationDays) * 24 : null,
        status: "requested", quoted_fare: null, created_at: new Date().toISOString(),
        driver_name: null, driver_phone: null, tracking_token: trackingToken, review_submitted: false,
      }, ...current]);

      setView("home");
      window.scrollTo({ top: 0, behavior: "smooth" });
      const reference = "#" + String(bookingId).slice(0, 7).toUpperCase();
      setNotice(trackingSaved
        ? "Booking request received! Your reference is " + reference + ". Your booking is saved on this device. POVAA will contact you on " + normalizedPhone + "."
        : "Your booking was received! Reference: " + reference + ". This browser blocks device storage, so keep this tab open to track the request. POVAA will contact you on " + normalizedPhone + ".");
      setDestination("");
      setScheduledAt("");
      setDurationHours("2");
    } catch (error) {
      setNotice(error instanceof Error ? error.message : "We couldn't submit your request. Please check your connection and try again, or call POVAA at 9961441424.");
    } finally {
      setBookingBusy(false);
    }
  }

  async function submitDriverApplication(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); setNotice("");
    if (!user || !supabase) { setAuthOpen(true); return; }
    const normalizedPhone = customerPhone.replace(/[\s()-]/g, "");
    if (!appName.trim() || !licenseNumber.trim() || !/^\+?[0-9]{10,15}$/.test(normalizedPhone)) {
      setNotice("Enter your full name, driving licence number and a valid phone number (10–15 digits).");
      return;
    }
    setApplicationBusy(true);
    const { error: contactError } = await supabase.rpc("update_customer_contact", {
      p_full_name: appName.trim(),
      p_phone: normalizedPhone,
    });
    if (contactError) {
      setApplicationBusy(false);
      setNotice(`Could not save your contact number: ${contactError.message}`);
      return;
    }
    setCustomerPhone(normalizedPhone);
    setProfile((current) => current ? { ...current, full_name: appName.trim(), phone: normalizedPhone } : current);
    const { error } = await supabase.from("driver_applications").insert({
      user_id: user.id, full_name: appName.trim(), license_number: licenseNumber.trim(), status: "pending",
    });
    setApplicationBusy(false);
    if (error) setNotice(error.code === "23505" ? "You already have a driver application with us." : error.message);
    else { setNotice("Application submitted. Our team will verify your details and contact you."); await refreshDriverData(); }
  }

  async function respondToQuote(bookingId: string, accept: boolean) {
    if (!supabase) return;
    setAdminBusyId(bookingId);
    const { error } = await supabase.rpc("respond_to_booking_quote", { p_booking_id: bookingId, p_accept: accept });
    setAdminBusyId("");
    if (error) setNotice(error.message);
    else { setNotice(accept ? "Quote accepted. POVAA will arrange your driver." : "Quote declined."); await refreshBookings(); }
  }

  async function updateQuote(booking: Booking) {
    if (!supabase || profile?.role !== "admin") return;
    const amount = Number(quoteDrafts[booking.id]);
    if (!Number.isFinite(amount) || amount <= 0) { setNotice("Enter a valid fare greater than zero."); return; }
    setAdminBusyId(booking.id);
    const { error } = await supabase.rpc("admin_set_booking_quote", {
      p_booking_id: booking.id,
      p_amount: amount,
    });
    setAdminBusyId("");
    if (error) setNotice(error.message);
    else { setNotice("Fare saved and sent to the customer."); await refreshBookings(); }
  }

  async function quoteAndReserveDriver(booking: Booking) {
    if (!supabase || profile?.role !== "admin") return;
    const amount = Number(quoteDrafts[booking.id]);
    const driverId = assignDrafts[booking.id];
    if (!Number.isFinite(amount) || amount <= 0) { setNotice("Enter a valid fare greater than zero."); return; }
    if (!driverId) { setNotice("Choose an approved driver before sending the quote."); return; }
    setAdminBusyId(booking.id);
    const { error } = await supabase.rpc("admin_set_booking_quote_and_reserve_driver", {
      p_booking_id: booking.id,
      p_amount: amount,
      p_driver_id: driverId,
    });
    setAdminBusyId("");
    if (error) setNotice(error.message);
    else {
      setNotice("Quote sent. The selected driver is reserved and will be notified only if the customer accepts.");
      await refreshBookings();
    }
  }

  async function assignDriver(booking: Booking) {
    if (!supabase || profile?.role !== "admin") return;
    const driverId = assignDrafts[booking.id];
    if (!driverId) { setNotice("Choose a verified driver first."); return; }
    setAdminBusyId(booking.id);
    const { error } = await supabase.rpc("admin_assign_driver", {
      p_booking_id: booking.id,
      p_driver_id: driverId,
    });
    setAdminBusyId("");
    if (error) setNotice(error.message);
    else { setNotice("Driver assigned."); await refreshBookings(); }
  }

  function exportAdminBookings() {
    if (profile?.role !== "admin") return;
    const headers = ["Booking ID","Received","Customer","Phone","Service","Pickup","Destination","Scheduled at","Duration","Status","Fare","Driver"];
    const rows = filteredAdminBookings.map((b) => [
      b.id, b.created_at, b.customer?.[0]?.full_name || b.guest_name || "",
      b.customer?.[0]?.phone || b.guest_phone || "",
      services.find((item) => item.id === b.service_type)?.title ?? b.service_type,
      b.pickup, b.destination || "", b.scheduled_at || "",
      b.service_type === "hourly" ? (b.duration_hours ? `${b.duration_hours} hours` : "") : b.service_type === "full_day" ? `${b.duration_hours ? b.duration_hours / 24 : 1} days` : "Single journey",
      b.status, b.quoted_fare ?? "", b.assigned_driver?.[0]?.full_name || "",
    ]);
    const cell = (value: unknown) => `"${String(value ?? "").replaceAll('"','""')}"`;
    const csv = [headers, ...rows].map((row) => row.map(cell).join(",")).join("\r\n");
    const blob = new Blob(["\uFEFF", csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `vayo-bookings-${new Date().toISOString().slice(0,10)}.csv`;
    document.body.appendChild(link); link.click(); link.remove(); URL.revokeObjectURL(url);
  }

  async function reviewApplication(applicationId: string, approve: boolean) {
    if (!supabase) return;
    setAdminBusyId(applicationId);
    const { error } = await supabase.rpc("review_driver_application", {
      p_application_id: applicationId, p_approve: approve,
    });
    setAdminBusyId("");
    if (error) setNotice(error.message);
    else { setNotice(approve ? "Driver approved." : "Application rejected."); await refreshAdminData(); }
  }

  async function respondToGuestQuote(bookingId: string, trackingToken: string, accept: boolean) {
    if (!supabase || !trackingToken) return;
    setAdminBusyId(bookingId);
    const { error } = await supabase.rpc("respond_to_guest_booking_quote", {
      p_booking_id: bookingId, p_tracking_token: trackingToken, p_accept: accept,
    });
    if (error) {
      setNotice(error.message);
    } else {
      setNotice(accept ? "Quote accepted. POVAA will confirm your driver details." : "Quote declined. Your request has been declined.");
      const { data, error: refreshError } = await supabase.rpc("get_guest_booking_progress", { p_tracking_tokens: guestTrackingTokens });
      if (!refreshError) setGuestBookings((data ?? []) as GuestBookingProgress[]);
    }
    setAdminBusyId("");
  }


  async function submitGuestReview(bookingId: string, trackingToken: string) {
    if (!supabase || !trackingToken) return;
    const draft = guestReviewDrafts[bookingId] ?? { rating: 5, text: "" };
    const cleanReview = draft.text.trim();
    if (cleanReview.length < 8 || cleanReview.length > 600) { setNotice("Please write between 8 and 600 characters."); return; }
    setAdminBusyId(bookingId);
    const { error } = await supabase.rpc("submit_guest_booking_review", {
      p_booking_id: bookingId, p_tracking_token: trackingToken,
      p_rating: draft.rating, p_review_text: cleanReview,
    });
    if (error) setNotice(error.message);
    else {
      setNotice("Thank you! Your trip review has been submitted.");
      setGuestReviewDrafts((current) => ({ ...current, [bookingId]: { rating: 5, text: "" } }));
      const { data, error: refreshError } = await supabase.rpc("get_guest_booking_progress", { p_tracking_tokens: guestTrackingTokens });
      if (!refreshError) setGuestBookings((data ?? []) as GuestBookingProgress[]);
      const { data: reviews } = await supabase.from("vayo_public_reviews").select("id,booking_id,rating,review_text,created_at").order("created_at", { ascending: false }).limit(6);
      if (reviews) setCustomerReviews(reviews as CustomerReview[]);
    }
    setAdminBusyId("");
  }

  async function driverProgress(bookingId: string, nextStatus: "driver_on_way" | "in_progress" | "completed") {
    if (!supabase) return;
    setAdminBusyId(bookingId);
    const { error } = await supabase.rpc("driver_update_booking_status", {
      p_booking_id: bookingId, p_new_status: nextStatus,
    });
    setAdminBusyId("");
    if (error) setNotice(error.message);
    else { setNotice("Trip status updated."); await refreshBookings(); }
  }

  const myBookings = bookings.filter((b) => profile?.role === "admin" || b.customer_id === user?.id);
  const filteredAdminBookings = bookings.filter((b) => {
    const term = adminBookingSearch.trim().toLowerCase();
    const customer = b.customer?.[0]?.full_name || b.guest_name || "";
    const phone = b.customer?.[0]?.phone || b.guest_phone || "";
    const searchable = [b.id, customer, phone, b.pickup, b.destination || ""].join(" ").toLowerCase();
    return (!term || searchable.includes(term))
      && (adminBookingStatus === "all" || b.status === adminBookingStatus)
      && (adminBookingService === "all" || b.service_type === adminBookingService);
  });
  const assignedBookings = bookings.filter((b) => b.driver_id === user?.id);
  const driverActiveTrips = assignedBookings.filter((b) => ["assigned","driver_on_way","in_progress"].includes(b.status));
  const driverCompletedTrips = assignedBookings.filter((b) => b.status === "completed");
  const driverCompletedFareValue = driverCompletedTrips.reduce((sum,b) => sum + Number(b.quoted_fare ?? 0),0);
  const visibleDriverTrips = assignedBookings.filter((b) => driverTripFilter === "all" || (driverTripFilter === "active" ? ["assigned","driver_on_way","in_progress"].includes(b.status) : driverTripFilter === "completed" ? b.status === "completed" : b.status === driverTripFilter));
  const pendingCount = bookings.filter((b) => b.status === "requested").length;
  const revenueQuotes = bookings.filter((b) => b.quoted_fare !== null).length;
  const todayKey = new Date().toLocaleDateString("en-CA", { timeZone: "Asia/Kolkata" });
  const monthKey = todayKey.slice(0, 7);
  const adminTodayBookings = bookings.filter((b) => b.created_at && new Date(b.created_at).toLocaleDateString("en-CA", { timeZone: "Asia/Kolkata" }) === todayKey).length;
  const adminMonthCompleted = bookings.filter((b) => b.status === "completed" && b.created_at && new Date(b.created_at).toLocaleDateString("en-CA", { timeZone: "Asia/Kolkata" }).slice(0, 7) === monthKey);
  const adminMonthRevenue = adminMonthCompleted.reduce((sum, b) => sum + Number(b.quoted_fare ?? 0), 0);
  const adminActiveDrivers = new Set(bookings.filter((b) => b.driver_id && ["assigned", "driver_on_way", "in_progress"].includes(b.status)).map((b) => b.driver_id)).size;
  const adminCancelled = bookings.filter((b) => b.status === "cancelled").length;
  const adminTrend = Array.from({ length: 7 }, (_, index) => {
    const date = new Date();
    date.setDate(date.getDate() - (6 - index));
    const key = date.toLocaleDateString("en-CA", { timeZone: "Asia/Kolkata" });
    return { key, label: new Intl.DateTimeFormat("en-IN", { timeZone: "Asia/Kolkata", weekday: "short" }).format(date), count: bookings.filter((b) => b.created_at && new Date(b.created_at).toLocaleDateString("en-CA", { timeZone: "Asia/Kolkata" }) === key).length };
  });
  const adminTrendMax = Math.max(1, ...adminTrend.map((day) => day.count));

  function openAuth(mode: "signin" | "signup") {
    setDesktopMenuOpen(null);
    setMenuOpen(false);
    setMobileExpanded(null);
    setAuthMode(mode);
    setAuthError("");
    setAuthMessage("");
    setAuthOpen(true);
  }

  function go(next: View) {
    setView(next);
    setMenuOpen(false);
    setDesktopMenuOpen(null);
    setMobileExpanded(null);
    setNotice("");
    if (next === "bookings") void refreshBookings();
    if (next === "tracking") setGuestBookingsLoading(true);
    if (next === "admin") void refreshAdminData();
    if (next === "driver") void refreshBookings();
  }

  function goHome() {
    go("home");
    window.setTimeout(() => {
      window.scrollTo({ top: 0, behavior: "smooth" });
    }, 60);
  }

  function goToHomeSection(sectionId: string) {
    setView("home");
    setMenuOpen(false);
    setDesktopMenuOpen(null);
    setMobileExpanded(null);
    setNotice("");
    window.setTimeout(() => {
      document.getElementById(sectionId)?.scrollIntoView({ behavior: "smooth", block: "start" });
    }, 80);
  }

  function handleFooterPointerMove(event: ReactPointerEvent<HTMLDivElement>) {
    if (event.pointerType !== "mouse" || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;

    const stage = event.currentTarget;
    const bounds = stage.getBoundingClientRect();
    if (!bounds.width || !bounds.height) return;

    const x = Math.max(-1, Math.min(1, (event.clientX - (bounds.left + bounds.width / 2)) / (bounds.width / 2)));
    const y = Math.max(-1, Math.min(1, (event.clientY - (bounds.top + bounds.height / 2)) / (bounds.height / 2)));
    stage.style.setProperty("--light-x", `${((x + 1) / 2) * 100}%`);
    stage.style.setProperty("--light-y", `${((y + 1) / 2) * 100}%`);
    stage.style.setProperty("--light-opacity", "1");
    const cars = stage.querySelectorAll<HTMLElement>(".footer-floating-car");
    const response = [
      { x: 17, y: 12 },
      { x: 11, y: 8 },
      { x: 14, y: 10 },
    ];

    cars.forEach((car, index) => {
      const strength = response[index] ?? response[0];
      car.style.setProperty("--mouse-x", `${x * strength.x}px`);
      car.style.setProperty("--mouse-y", `${y * strength.y}px`);
    });
  }

  function resetFooterPointer(event?: ReactPointerEvent<HTMLDivElement>) {
    const stage = event?.currentTarget ?? document.querySelector<HTMLElement>(".footer-showcase-stage");
    stage?.style.setProperty("--light-opacity", "0");
    const cars = stage?.querySelectorAll<HTMLElement>(".footer-floating-car");
    cars?.forEach((car) => {
      car.style.setProperty("--mouse-x", "0px");
      car.style.setProperty("--mouse-y", "0px");
    });
  }

  return (
    <div className="app-shell" id="top">
      <header className="topbar">
        <Link href="/" className="brand" aria-label="POVAA home" title="Go to home" onClick={(e) => { e.preventDefault(); goHome(); }}>
          <span className="brand-mark">P</span>
          <span><span className="brand-name">POVAA</span><span className="brand-ride">RIDE</span><span className="brand-tag">PERSONAL DRIVER SERVICE</span></span>
        </Link>

        <div className="top-actions">
          <nav className="desktop-links" aria-label="Main navigation">
            <button className={`nav-link nav-trigger ${desktopMenuOpen === "services" ? "active" : ""}`} aria-expanded={desktopMenuOpen === "services"} aria-controls="vayo-services-menu" onClick={() => setDesktopMenuOpen(desktopMenuOpen === "services" ? null : "services")}>
              Services <ChevronDown size={13}/>
            </button>
            <button className={`nav-link nav-trigger ${desktopMenuOpen === "resources" ? "active" : ""}`} aria-expanded={desktopMenuOpen === "resources"} aria-controls="vayo-resources-menu" onClick={() => setDesktopMenuOpen(desktopMenuOpen === "resources" ? null : "resources")}>
              Resources <ChevronDown size={13}/>
            </button>
            <button className={`nav-link nav-trigger ${desktopMenuOpen === "pricing" ? "active" : ""}`} aria-expanded={desktopMenuOpen === "pricing"} aria-controls="vayo-pricing-menu" onClick={() => setDesktopMenuOpen(desktopMenuOpen === "pricing" ? null : "pricing")}>
              Pricing <ChevronDown size={13}/>
            </button>
            <button className="nav-link nav-direct" onClick={() => go("driver")}>For drivers</button>
            {user && profile?.role === "driver" && <button className={`nav-link nav-direct ${view === "driver" ? "active" : ""}`} onClick={() => go("driver")}>Driver desk</button>}
            {user && profile?.role === "admin" && <button className={`nav-link nav-direct ${view === "admin" ? "active" : ""}`} onClick={() => go("admin")}>Admin</button>}
          </nav>

          {user && (
            <div className="vayo-notification-wrap">
              <button className="vayo-notification-trigger" aria-label={`Notifications, ${unreadNotifications} unread`} aria-expanded={notificationsOpen} onClick={() => setNotificationsOpen((open) => !open)}>
                <Bell size={18}/>
                {unreadNotifications > 0 && <span className="vayo-notification-count">{unreadNotifications > 9 ? "9+" : unreadNotifications}</span>}
              </button>
              {notificationsOpen && <div className="vayo-notification-panel">
                <div className="vayo-notification-panel-head"><div><strong>Notifications</strong><small>{unreadNotifications} unread</small></div><button onClick={() => void markAllNotificationsRead()} disabled={unreadNotifications === 0}>Mark all read</button></div>
                <div className="vayo-notification-list">
                  {notifications.length === 0 ? <div className="vayo-notification-empty">You’re all caught up. Booking updates will appear here.</div> : notifications.map((item) => <button type="button" className={`vayo-notification-item ${item.read_at ? "" : "unread"}`} key={item.id} onClick={() => void markNotificationRead(item)}>
                    <span className="vayo-notification-icon"><Bell size={15}/></span><span className="vayo-notification-copy"><strong>{item.title}</strong><span>{item.message}</span><small>{new Date(item.created_at).toLocaleString("en-IN", { dateStyle: "medium", timeStyle: "short" })}</small></span>
                    {!item.read_at && <i/>}
                  </button>)}
                </div>
              </div>}
            </div>
          )}
          <div className="nav-account">
            {user ? (
              <>
                <button className="nav-login" onClick={() => go("bookings")}>My bookings</button>
                {profile?.role === "admin" ? <button className="nav-login" onClick={() => go("admin")}>Admin desk</button> : profile?.role === "driver" ? <button className="nav-login" onClick={() => go("driver")}>Driver desk</button> : <button className="nav-login" onClick={() => goToHomeSection("book-driver")}>Book a driver</button>}
                <button className="nav-signup" onClick={signOut}>Sign out</button>
              </>
            ) : (
              <>
                <button className="nav-login" onClick={() => go("tracking")}>My bookings</button>
                <button className="nav-login" onClick={() => openAuth("signin")}>Driver / Admin login</button>
                <button className="nav-signup" onClick={() => goToHomeSection("book-driver")}>Book a driver</button>
              </>
            )}
          </div>

          <button className="mobile-menu" aria-label={menuOpen ? "Close navigation menu" : "Open navigation menu"} aria-expanded={menuOpen} onClick={() => { setMenuOpen(!menuOpen); setDesktopMenuOpen(null); setMobileExpanded(null); }}>
            {menuOpen ? <X size={22}/> : <Menu size={20}/>}
          </button>
        </div>

        {desktopMenuOpen && (
          <>
            <button className="nav-mega-backdrop" aria-label="Close navigation menu" onClick={() => setDesktopMenuOpen(null)}/>
            <div id={`vayo-${desktopMenuOpen}-menu`} className={`nav-mega-panel nav-mega-${desktopMenuOpen}`} role="region" aria-label={`${desktopMenuOpen} menu`}>
              {desktopMenuOpen === "services" && (
                <>
                  <div className="nav-mega-intro">
                    <span className="nav-mega-kicker">POVAA SERVICES</span>
                    <h2>One driver. Three ways to travel.</h2>
                    <p>Choose the kind of help you need. A POVAA driver comes to you and drives your own car.</p>
                    <button className="nav-mega-cta" onClick={() => goToHomeSection("book-driver")}>Book a driver <ArrowRight size={15}/></button>
                  </div>
                  <div className="nav-mega-content">
                    <span className="nav-mega-label">CHOOSE A SERVICE</span>
                    <div className="nav-mega-service-list">
                      {services.map((item, index) => (
                        <button className="nav-mega-item" key={item.id} onClick={() => goToHomeSection("services")}>
                          <span className="nav-mega-index">0{index + 1}</span>
                          <span className="nav-mega-item-copy"><strong>{item.title}</strong><small>{item.description}</small></span>
                          <ArrowUpRight size={16}/>
                        </button>
                      ))}
                    </div>
                  </div>
                </>
              )}

              {desktopMenuOpen === "resources" && (
                <>
                  <div className="nav-mega-intro">
                    <span className="nav-mega-kicker">HERE TO HELP</span>
                    <h2>Everything you need to get moving.</h2>
                    <p>Find out how the service works, get help with a booking, or learn how to join the POVAA driver network.</p>
                  </div>
                  <div className="nav-mega-content">
                    <span className="nav-mega-label">EXPLORE POVAA</span>
                    <div className="nav-mega-resource-grid">
                      <button className="nav-mega-resource" onClick={() => goToHomeSection("top")}>
                        <strong>How it works</strong><small>See how a driver request becomes a confirmed trip.</small><ArrowUpRight size={16}/>
                      </button>
                      <button className="nav-mega-resource" onClick={() => goToHomeSection("help")}>
                        <strong>Customer help</strong><small>Find the right place to start with your booking.</small><ArrowUpRight size={16}/>
                      </button>
                      <button className="nav-mega-resource" onClick={() => go("driver")}>
                        <strong>Driver opportunities</strong><small>Learn about applying to drive with POVAA.</small><ArrowUpRight size={16}/>
                      </button>
                    </div>
                  </div>
                </>
              )}

              {desktopMenuOpen === "pricing" && (
                <>
                  <div className="nav-mega-intro">
                    <span className="nav-mega-kicker">CLEAR BEFORE YOU CONFIRM</span>
                    <h2>Your fare, shared upfront.</h2>
                    <p>POVAA reviews each request and shares the fare with you before the booking moves ahead.</p>
                    <button className="nav-mega-cta" onClick={() => goToHomeSection("charges")}>Explore fare process <ArrowRight size={15}/></button>
                  </div>
                  <div className="nav-mega-content">
                    <span className="nav-mega-label">NEXT STEPS</span>
                    <div className="nav-mega-resource-grid nav-mega-pricing-grid">
                      <button className="nav-mega-resource" onClick={() => goToHomeSection("charges")}>
                        <strong>How fares work</strong><small>Understand when your price is shared and approved.</small><ArrowUpRight size={16}/>
                      </button>
                      <button className="nav-mega-resource" onClick={() => goToHomeSection("book-driver")}>
                        <strong>Request a quote</strong><small>Send your trip details to the POVAA team.</small><ArrowUpRight size={16}/>
                      </button>
                    </div>
                  </div>
                </>
              )}
            </div>
          </>
        )}

        {menuOpen && (
          <div className="mobile-nav-overlay" role="dialog" aria-modal="true" aria-label="POVAA navigation">
            <div className="mobile-nav-top">
              <Link href="/" className="brand" aria-label="POVAA home" title="Go to home" onClick={(e) => { e.preventDefault(); goHome(); }}>
                <span className="brand-mark">P</span>
                <span><span className="brand-name">POVAA</span><span className="brand-tag">PERSONAL DRIVER SERVICE</span></span>
              </Link>
              <div className="mobile-nav-actions">
                {!user ? (
                  <button className="mobile-signup" onClick={() => goToHomeSection("book-driver")}>Book a driver</button>
                ) : (
                  <button className="mobile-signup" onClick={() => go("bookings")}>My bookings</button>
                )}
                <button className="mobile-close" aria-label="Close navigation menu" onClick={() => { setMenuOpen(false); setMobileExpanded(null); }}><X size={23}/></button>
              </div>
            </div>

            <nav className="mobile-nav-list" aria-label="Mobile navigation">
              <section className="mobile-nav-group">
                <button className="mobile-nav-toggle" aria-expanded={mobileExpanded === "services"} onClick={() => setMobileExpanded(mobileExpanded === "services" ? null : "services")}>
                  Services <ChevronDown size={18}/>
                </button>
                {mobileExpanded === "services" && (
                  <div className="mobile-nav-submenu">
                    {services.map((item) => (
                      <button key={item.id} onClick={() => goToHomeSection("services")}><strong>{item.title}</strong><small>{item.description}</small></button>
                    ))}
                  </div>
                )}
              </section>

              <section className="mobile-nav-group">
                <button className="mobile-nav-toggle" aria-expanded={mobileExpanded === "resources"} onClick={() => setMobileExpanded(mobileExpanded === "resources" ? null : "resources")}>
                  Resources <ChevronDown size={18}/>
                </button>
                {mobileExpanded === "resources" && (
                  <div className="mobile-nav-submenu">
                    <button onClick={() => goToHomeSection("top")}><strong>How it works</strong><small>See the steps from request to driver assignment.</small></button>
                    <button onClick={() => goToHomeSection("help")}><strong>Customer help</strong><small>Get help with a booking.</small></button>
                  </div>
                )}
              </section>

              <section className="mobile-nav-group">
                <button className="mobile-nav-toggle" aria-expanded={mobileExpanded === "pricing"} onClick={() => setMobileExpanded(mobileExpanded === "pricing" ? null : "pricing")}>
                  Pricing <ChevronDown size={18}/>
                </button>
                {mobileExpanded === "pricing" && (
                  <div className="mobile-nav-submenu">
                    <button onClick={() => goToHomeSection("charges")}><strong>How fares work</strong><small>Your fare is shared before you confirm.</small></button>
                    <button onClick={() => goToHomeSection("book-driver")}><strong>Request a quote</strong><small>Tell us about your journey.</small></button>
                  </div>
                )}
              </section>

              <button className="mobile-nav-direct" onClick={() => go("driver")}>For drivers <ArrowUpRight size={17}/></button>
              {user && <button className="mobile-nav-direct" onClick={() => go("bookings")}>My bookings <ArrowUpRight size={17}/></button>}
              {user && profile?.role === "driver" && <button className="mobile-nav-direct" onClick={() => go("driver")}>Driver desk <ArrowUpRight size={17}/></button>}
              {user && profile?.role === "admin" && <button className="mobile-nav-direct" onClick={() => go("admin")}>Admin dashboard <ArrowUpRight size={17}/></button>}
            </nav>

            <div className="mobile-nav-bottom">
              <button className="mobile-login" onClick={() => go(user ? "bookings" : "tracking")}>My bookings</button>
              {!user && <button className="mobile-login" onClick={() => openAuth("signin")}>Already have an account? <strong>Log in</strong></button>}
              {user && <button className="mobile-login" onClick={signOut}>Sign out</button>}
              <span>Your car. Your journey. Our driver.</span>
            </div>
          </div>
        )}
      </header>

      {!configured && <div className="notice" style={{ margin: "16px 5.5vw 0" }}><AlertCircle size={16}/> Preview mode: connect Supabase to activate email/password accounts, save bookings and use the driver/admin workflows. Add your project URL and publishable key to <strong>.env.local</strong>.</div>}
      {notice && <div className="alert success" style={{ margin: "15px 5.5vw 0" }}>{notice}</div>}

      {view === "home" && (
        <>
          <main className="hero vayo-poster-hero" id="home">
            <div className="poster-title-wrap">
              <h1 className="poster-title">
                <span>POVAA</span><small className="poster-ride-word">RIDE</small>
              </h1>
            </div>

            <div className="poster-headline-row">
              <div className="poster-meta poster-meta-large">
                <span>STARTING IN</span>
                <strong>WAYANAD</strong>
              </div>
              <div className="poster-meta poster-meta-right poster-meta-large">
                <span>YOUR TRIP, YOUR WAY</span>
                <strong>PER KM · HOURLY · FULL DAY</strong>
              </div>
            </div>

            <div className="poster-rule" />
            <p className="poster-tagline">YOUR CAR. YOUR JOURNEY. OUR DRIVER.</p>
            <p className="poster-subline">A PERSONAL DRIVER FOR THE CAR YOU ALREADY OWN.</p>

            <div className="poster-main-row">
              <div className="poster-cta-column poster-cta-left">
                <span className="poster-cta-eyebrow">NEED A DRIVER?</span>
                <strong>BOOK YOUR<br/>NEXT JOURNEY</strong>
                <button className="poster-pill-button" onClick={() => document.getElementById("book-driver")?.scrollIntoView({ behavior: "smooth", block: "start" })}>
                  BOOK A DRIVER <ArrowRight size={15}/>
                </button>
              </div>

              <Link href="/highway-run" className="poster-car-scene poster-car-game-link" aria-label="Play POVAA Highway Run game" title="Click to play POVAA Highway Run">
                <svg className="poster-car-svg" viewBox="0 0 700 330" role="img" aria-labelledby="poster-car-title poster-car-desc">
                  <title id="poster-car-title">POVAA Porsche 911</title>
                  <desc id="poster-car-desc">A cream Porsche 911 coupe in a clean illustrated side profile.</desc>
                  <path className="poster-car-ground" d="M63 263 605 263 661 280 122 291Z"/>
                  <path className="poster-road-line" d="M86 303H620"/>
                  <g className="poster-car-body-group">
                    <path className="poster-car-rear-shadow" d="M92 216 127 184Q149 163 205 151L270 132 306 91Q326 70 366 67L443 70Q479 73 510 105L553 145 612 159Q640 168 650 199L646 238H585Q575 190 526 190 477 190 467 238H258Q248 190 199 190 150 190 141 238H96Z"/>
                    <path className="poster-car-body" d="M88 211 124 181Q147 159 204 147L265 133 305 91Q325 69 365 66L441 69Q481 72 511 104L551 143 610 157Q641 166 651 199L646 234 585 237Q577 188 527 188 477 188 467 237H258Q249 188 199 188 149 188 141 237H95Z"/>
                    <path className="poster-car-lower-green" d="M260 205 Q276 218 300 218 H410 Q440 218 467 205 L467 237 H258Z"/>
                    <path className="poster-car-side-light" d="M114 205 150 178Q162 166 190 160L243 149 265 147 250 203 113 224Z"/>
                    <path className="poster-car-window-frame" d="M267 132 306 92Q326 74 365 72L438 75Q473 77 500 108L529 141 405 145Z"/>
                    <path className="poster-car-window" d="M281 128 313 96Q330 80 366 79L435 82Q465 84 489 111L514 136 405 140Z"/>
                    <path className="poster-car-windshield-line" d="M403 91 415 146"/>
                    <path className="poster-car-door-line" d="M411 157 402 224M423 160 538 158"/>
                    <path className="poster-car-door-handle" d="M456 174h30"/>
                    <path className="poster-car-front-grille" d="M570 190 619 199 626 218 565 216Z"/>
                    <path className="poster-car-grille-line" d="M582 200h35M579 207h41"/>
                    <path className="poster-car-headlight" d="m114 194 32-13 18 1-9 25-39 8Z"/>
                    <path className="poster-car-tail-light" d="m613 179 19 8 8 21-30-5Z"/>
                    <path className="poster-car-bumper" d="M96 230 139 234M590 236l48-3"/>
                    <g className="poster-car-wheel" transform="translate(200 239)">
                      <circle r="49" className="poster-wheel-outer"/>
                      <circle r="34" className="poster-wheel-inner"/>
                      <g className="poster-wheel-spin">
                        <circle r="25" className="poster-wheel-hub"/>
                        <path d="M0-24V24M-24 0H24M-17-17 17 17M17-17-17 17" className="poster-wheel-spokes"/>
                      </g>
                      <circle r="8" className="poster-wheel-center"/>
                    </g>
                    <g className="poster-car-wheel" transform="translate(527 239)">
                      <circle r="49" className="poster-wheel-outer"/>
                      <circle r="34" className="poster-wheel-inner"/>
                      <g className="poster-wheel-spin">
                        <circle r="25" className="poster-wheel-hub"/>
                        <path d="M0-24V24M-24 0H24M-17-17 17 17M17-17-17 17" className="poster-wheel-spokes"/>
                      </g>
                      <circle r="8" className="poster-wheel-center"/>
                    </g>
                    <path className="poster-car-top-highlight" d="M287 92q18-17 44-17h107q26 0 45 24"/>
                    <path className="poster-car-body" d="M95 211 72 216 71 229 96 232Z"/>
                    <path className="poster-car-headlight" d="M91 197q18-9 34-8l-10 13-23 5Z"/>
                    <path className="poster-car-tail-light" d="M631 174q17 3 23 14l-22-2Z"/>
                    <path className="poster-car-bumper" d="M78 231h62M590 237h60"/>
                    <path d="M331 80q22-11 51-10h55" fill="none" stroke="#fffdf7" strokeWidth="3" opacity=".85"/>
                  </g>
                </svg>
                
              </Link>

              <div className="poster-cta-column poster-cta-right">
                <span className="poster-cta-eyebrow">WANT TO DRIVE?</span>
                <strong>JOIN THE<br/>POVAA NETWORK</strong>
                <button className="poster-pill-button" onClick={() => user ? go("driver") : openAuth("signup")}>
                  BECOME A DRIVER <ArrowUpRight size={15}/>
                </button>
              </div>
            </div>

            <div className="poster-bottom-rule" />
            <div className="poster-bottom-meta">
              <span>STARTING IN WAYANAD, KERALA</span>
              <span>YOUR CAR STAYS YOURS <i>·</i> POVAA / 01</span>
            </div>
          </main>

          <section className="vayo-stats-section" aria-label="POVAA service statistics">
            <div className="vayo-stats-heading">
              <span className="eyebrow">POVAA IN NUMBERS</span>
              <h2>Every journey adds up.</h2>
              <p>Real numbers from the POVAA platform, updated from our booking database.</p>
            </div>
            <div className="vayo-stats-grid">
              <article className="vayo-stat-item">
                <span className="vayo-stat-number">{publicStats ? <AnimatedMetric value={publicStats.completed_trips} /> : "—"}<span>+</span></span>
                <span className="vayo-stat-label">COMPLETED TRIPS</span>
              </article>
              <article className="vayo-stat-item">
                <span className="vayo-stat-number">{publicStats ? <AnimatedMetric value={publicStats.registered_drivers} /> : "—"}<span>+</span></span>
                <span className="vayo-stat-label">REGISTERED DRIVERS</span>
              </article>
              <article className="vayo-stat-item">
                <span className="vayo-stat-number">{publicStats ? <AnimatedMetric value={publicStats.customers_served} /> : "—"}<span>+</span></span>
                <span className="vayo-stat-label">CUSTOMERS SERVED</span>
              </article>
            </div>
            <span className="vayo-stats-footnote">LIVE COUNTS · SOURCED FROM POVAA BOOKINGS &amp; PROFILES</span>
          </section>

          <section className="vayo-reviews-section" aria-label="Verified customer reviews">
            <div className="vayo-reviews-heading">
              <span className="eyebrow">REAL TRIPS. REAL WORDS.</span>
              <h2>Good journeys are worth sharing.</h2>
              <p>Every journey has a story. Here’s what our customers say.</p>
            </div>
            {customerReviews.length ? <div className="vayo-reviews-showcase">
              <div className="vayo-reviews-stage" aria-live="polite">
                {customerReviews.map((review, index) => <article className={`vayo-review-card vayo-review-slide ${index === activeReviewIndex ? "is-active" : index === (activeReviewIndex + 1) % customerReviews.length ? "is-next" : ""}`} key={review.id} aria-hidden={index !== activeReviewIndex}>
                  <div className="vayo-review-top"><span className="vayo-review-stars" aria-label={`${review.rating} out of 5 stars`}>{Array.from({ length: 5 }, (_, i) => <span key={i} className={i < review.rating ? "is-filled" : ""}>★</span>)}</span><span className="vayo-review-verified"><ShieldCheck size={13}/> VERIFIED TRIP</span></div>
                  <p>“{review.review_text}”</p><div className="vayo-review-meta"><strong>POVAA customer</strong><span>{new Date(review.created_at).toLocaleDateString("en-IN", { month: "short", year: "numeric" })}</span></div>
                </article>)}
              </div>
              <div className="vayo-reviews-controls">
                <span className="vayo-reviews-count">{String(activeReviewIndex + 1).padStart(2, "0")} <i>/</i> {String(customerReviews.length).padStart(2, "0")}</span>
                <div className="vayo-reviews-dots" aria-label="Choose a customer review">
                  {customerReviews.map((review, index) => <button key={review.id} type="button" className={index === activeReviewIndex ? "is-active" : ""} aria-label={`Show review ${index + 1}`} aria-pressed={index === activeReviewIndex} onClick={() => setActiveReviewIndex(index)} />)}
                </div>
                <div className="vayo-reviews-arrows">
                  <button type="button" aria-label="Previous review" onClick={() => setActiveReviewIndex((activeReviewIndex - 1 + customerReviews.length) % customerReviews.length)}>←</button>
                  <button type="button" aria-label="Next review" onClick={() => setActiveReviewIndex((activeReviewIndex + 1) % customerReviews.length)}>→</button>
                </div>
              </div>
            </div> : <div className="vayo-reviews-empty"><ShieldCheck size={19}/><span>Verified reviews will appear here after customers share feedback on completed trips.</span></div>}
          </section>

          <section className="pricing-section" id="charges">
            <div className="pricing-heading">
              <div className="eyebrow">Before you book</div>
              <h2>No guesswork on the fare.</h2>
              <p>Send us the details of your trip. The POVAA team will review the request and share a price for you to accept before the booking is confirmed.</p>
            </div>
            <div className="pricing-cards">
              <article className="pricing-card">
                <span className="pricing-step">01 / REQUEST</span>
                <h3>Tell us about the trip</h3>
                <p>Choose one-way, hourly or full-day service and share your pickup details.</p>
              </article>
              <article className="pricing-card">
                <span className="pricing-step">02 / REVIEW</span>
                <h3>See your fare first</h3>
                <p>We send you the fare through your POVAA account. No price is made up on this page.</p>
              </article>
              <article className="pricing-card">
                <span className="pricing-step">03 / DECIDE</span>
                <h3>Accept when ready</h3>
                <p>Review the quote and choose whether to accept it. The booking moves ahead after you agree.</p>
              </article>
            </div>
            <button className="pricing-cta" onClick={() => document.getElementById("book-driver")?.scrollIntoView({ behavior: "smooth", block: "start" })}>
              See booking form <ArrowRight size={16}/>
            </button>
          </section>

          <section className="section" id="services">
            <div className="section-head">
              <div>
                <div className="eyebrow">Choose what suits your day</div>
                <h2>Three ways to book.</h2>
                <p className="section-sub">The driver comes to you and drives the car you already own.</p>
              </div>
            </div>
            <div className="service-grid">
              {services.map((item, index) => <button key={item.id} className="service-card" onClick={() => { setService(item.id); document.getElementById("book-driver")?.scrollIntoView({ behavior: "smooth" }); }} style={{ textAlign: "left" }}>
                <span className="service-number">0{index + 1} / 03</span>
                <h3>{item.title}</h3>
                <p>{item.id === "one_way" ? "A driver for one trip from your pickup point to your destination." : item.id === "hourly" ? "Keep a driver with you for the number of hours you need." : "Book a driver for the day, for errands, visits or a longer outing."}</p>
                <span className="service-card-link">Choose this service <ArrowRight size={14}/></span>
              </button>)}
            </div>
          </section>

          <section className="booking-wrap" id="book-driver">
            <div className="booking-panel">
              <aside className="booking-aside">
                <div className="eyebrow">Make a request</div>
                <h2>We&apos;ll take it from here.</h2>
                <p>Share the basics of your trip. The POVAA team will check the details, send you a fare and arrange a driver once you accept.</p>
                <div className="aside-note"><ShieldCheck size={17}/> Driver applications are reviewed before approval.</div>
              </aside>
              <form className="booking-form" onSubmit={submitBooking}>
                <h3 className="form-title">Book a professional driver</h3><p className="form-sub">Tell us where and when you need a driver. We&apos;ll review your request and share the fare before confirming.</p>
                <div className="service-options vayo-service-options" role="group" aria-label="Choose a driver service">
                  {services.map((item) => <button type="button" key={item.id} aria-pressed={service === item.id} className={`service-option ${service === item.id ? "selected" : ""}`} onClick={() => setService(item.id)}>
                    {item.id === "one_way" ? <Navigation size={17}/> : item.id === "hourly" ? <Clock3 size={17}/> : <CalendarClock size={17}/>}
                    <span><strong>{item.title}</strong><small>{item.id === "one_way" ? "One destination to another" : item.id === "hourly" ? "Keep a driver by the hour" : "A driver for the whole day"}</small></span>
                  </button>)}
                </div>
                <div className="field-grid">
                  <div className="field"><label htmlFor="customer-name">FULL NAME</label><input id="customer-name" type="text" autoComplete="name" value={customerName} onChange={(e) => setCustomerName(e.target.value)} placeholder="Enter your full name" minLength={2} maxLength={80} required/></div>
                  <div className="field"><label htmlFor="customer-phone">MOBILE NUMBER</label><input id="customer-phone" type="tel" autoComplete="tel" inputMode="tel" value={customerPhone} onChange={(e) => setCustomerPhone(e.target.value)} placeholder="10-digit mobile number" pattern="[+]?[0-9\s()-]{10,20}" maxLength={20} required/></div>
                </div>
                <div className="field-grid">
                  {user && savedLocations.length > 0 && <div className="vayo-saved-quick"><div className="vayo-saved-quick-head"><Bookmark size={13}/> SAVED LOCATIONS <span>Tap to fill a trip field</span></div><div className="vayo-saved-chips">{savedLocations.map((location) => <div className="vayo-saved-chip" key={location.id}><strong>{location.label}</strong><span>{location.address}</span><button type="button" onClick={() => setPickup(location.address)}>Pickup</button><button type="button" onClick={() => setDestination(location.address)}>Drop</button></div>)}</div></div>}
                  <div className="field"><label htmlFor="pickup">PICKUP LOCATION</label><input id="pickup" value={pickup} onChange={(e) => setPickup(e.target.value)} placeholder="Enter pickup address or landmark" autoComplete="street-address" required/></div>
                  <div className="field"><label htmlFor="destination">DESTINATION {service !== "one_way" && "(OPTIONAL)"}</label><input id="destination" value={destination} onChange={(e) => setDestination(e.target.value)} placeholder="Enter destination" required={service === "one_way"}/></div>
                </div>
                <div className="vayo-schedule-grid">
                  {service === "hourly" && <div className="field"><label htmlFor="duration">DRIVER DURATION</label><select id="duration" value={durationHours} onChange={(e) => setDurationHours(e.target.value)}>{Array.from({ length: 12 }, (_, i) => i + 1).map((hours) => <option key={hours} value={String(hours)}>{hours} {hours === 1 ? "hour" : "hours"}</option>)}</select></div>}
                  {service === "full_day" && <div className="field"><label htmlFor="duration-days">DRIVER DURATION</label><select id="duration-days" value={durationDays} onChange={(e) => setDurationDays(e.target.value)}>{Array.from({ length: 30 }, (_, i) => i + 1).map((days) => <option key={days} value={String(days)}>{days} {days === 1 ? "day" : "days"}</option>)}</select></div>}
                  <div className="field"><label htmlFor="datetime">DATE &amp; TIME</label><input id="datetime" type="datetime-local" min={new Date(Date.now() - new Date().getTimezoneOffset() * 60000).toISOString().slice(0, 16)} value={scheduledAt} onChange={(e) => setScheduledAt(e.target.value)}/><small className="vayo-field-hint">Leave blank if you need the earliest available driver.</small></div>
                </div>
                <div className="vayo-booking-summary" aria-live="polite">
                  <div className="vayo-booking-summary-top"><span>YOUR REQUEST</span><span className="vayo-booking-summary-badge">POVAA DRIVER</span></div>
                  <div className="vayo-booking-summary-route"><div><small>PICKUP</small><strong>{pickup.trim() || "Pickup location"}</strong></div><ArrowRight size={16}/><div><small>DESTINATION</small><strong>{destination.trim() || (service === "one_way" ? "Add destination" : "Flexible route")}</strong></div></div>
                  <div className="vayo-booking-summary-meta"><div><small>SERVICE</small><strong>{services.find((item) => item.id === service)?.title}</strong></div><div><small>WHEN</small><strong>{scheduledAt ? formatDateTime(new Date(scheduledAt).toISOString(), "Scheduled") : "As soon as possible"}</strong></div>{service === "hourly" && <div><small>DURATION</small><strong>{durationHours} hours</strong></div>}{service === "full_day" && <div><small>DURATION</small><strong>{durationDays} {Number(durationDays) === 1 ? "day" : "days"}</strong></div>}</div>
                </div>
                <div className="vayo-estimator">
                  <div className="vayo-estimator-head"><div><span className="eyebrow">PLAN YOUR TRIP</span><h4>Fare estimate</h4><p>{service === "one_way" ? "Distance-based · Fuel excluded." : service === "hourly" ? "Hourly driver service · Fuel excluded." : "Daily driver service · Fuel excluded."}</p></div><Wallet size={20}/></div>
                  {service === "one_way" && <div className="field"><label htmlFor="estimate-distance">ESTIMATED DISTANCE (KM)</label><input id="estimate-distance" type="number" min="0.1" max="1000" step="0.1" value={estimateDistance} onChange={(e) => setEstimateDistance(e.target.value)} /></div>}
                  {service === "one_way" && <p className="vayo-estimator-detail">Billable distance: {Math.max(Number(estimateDistance) || 0, 20)} km × {rupees(pricingSettings?.per_km_rate ?? 10)}/km. Minimum charge: {rupees(Math.max(20 * (pricingSettings?.per_km_rate ?? 10), pricingSettings?.minimum_fare ?? 0))}. Fuel not included.</p>}{service === "hourly" && <p className="vayo-estimator-detail">{durationHours} hour(s) × hourly rate</p>}
                  {service === "full_day" && <p className="vayo-estimator-detail">{durationDays} day(s) × {rupees(pricingSettings?.full_day_rate ?? 2000)}/day. Fuel costs excluded.</p>}
                  <div className="vayo-estimator-total">{estimatedFare !== null ? rupees(estimatedFare) : "Not configured yet"}</div>
                  <small>{estimatedFare !== null ? "Estimate only. Final fare is confirmed by the POVAA team after reviewing your request." : "POVAA admin needs to configure pricing rates before estimates can be shown."}</small>
                </div>
                <div className="form-foot"><span className="form-hint">No fare is charged at this stage. POVAA will share the admin-approved price with you.</span><button className="button button-dark" type="submit" disabled={bookingBusy}>{bookingBusy ? <Loader2 size={15} className="spinner"/> : null} Request a driver <ArrowRight size={14}/></button></div>
              </form>
            </div>
          </section>

          <section className="help-section" id="help">
            <div className="help-heading">
              <div className="eyebrow">A real person is behind the service</div>
              <h2>Need a hand?</h2>
              <p>Whether you need a driver or would like to work with us, here&apos;s where to start.</p>
            </div>
            <div className="help-cards">
              <article className="help-card">
                <span className="help-icon help-icon-dark"><Phone size={22} fill="currentColor"/></span>
                <div className="help-card-copy">
                  <span className="help-card-label">FOR CUSTOMERS</span>
                  <h3>Looking for a driver?</h3>
                  <p>Send us your trip details and we’ll get back to you with a fare.</p>
                  <a className="help-contact-card" href="tel:9961441424" aria-label="Call POVAA at 9961441424">
                    <span className="help-contact-icon"><Phone size={15}/></span>
                    <span><small>CALL US DIRECTLY</small><strong>9961441424</strong></span>
                  </a>
                  <button onClick={() => document.getElementById("book-driver")?.scrollIntoView({ behavior: "smooth", block: "start" })}>Make a booking request <ArrowRight size={14}/></button>
                </div>
              </article>
              <article className="help-card">
                <span className="help-icon help-icon-accent"><Mail size={22} fill="currentColor"/></span>
                <div className="help-card-copy">
                  <span className="help-card-label">FOR DRIVERS</span>
                  <h3>Interested in driving?</h3>
                  <p>Apply to join the local driver network. We’ll review your details before approval.</p>
                  <a className="help-contact-card help-contact-card-whatsapp" href="https://wa.me/919961441424" target="_blank" rel="noopener noreferrer" aria-label="Message POVAA on WhatsApp at 9961441424">
                    <span className="help-contact-icon"><MessageCircle size={15}/></span>
                    <span><small>CHAT WITH US ON WHATSAPP</small><strong>9961441424</strong></span>
                  </a>
                  <button onClick={() => go("driver")}>Read about applying <ArrowRight size={14}/></button>
                </div>
              </article>
            </div>
          </section>
        </>
      )}

      {view === "tracking" && (
        <main className="page-content">
          <div className="page-heading"><div><div className="eyebrow">This device</div><h1>My bookings</h1><p className="section-sub">Track the requests saved in this browser. Updates refresh automatically.</p></div><button className="button button-dark" onClick={() => goToHomeSection("book-driver")}>New booking <ArrowRight size={14}/></button></div>
          <div className="data-panel">
            <div className="data-panel-head"><div><h3>Your booking progress</h3><span className="section-sub">Private device-based access · No customer login required</span></div><div className="inline-control"><button className="small-button" onClick={() => { setGuestBookingsLoading(true); void supabase?.rpc("get_guest_booking_progress", { p_tracking_tokens: guestTrackingTokens }).then(({data,error}) => { if (!error) setGuestBookings((data ?? []) as GuestBookingProgress[]); setGuestBookingsLoading(false); }); }}>Refresh</button><button className="small-button" style={{background:"#eee",color:"#555"}} onClick={() => { setGuestTrackingTokens([]); setGuestBookings([]); try { localStorage.removeItem("vayo_guest_booking_tokens_v1"); } catch {} }}>Clear this device</button></div></div>
            {guestBookingsLoading && guestBookings.length === 0 ? <div className="empty-state"><Loader2 size={20} className="spinner"/><p>Loading your bookings…</p></div> : guestBookings.length === 0 ? <div className="empty-state"><CarFront size={22}/><p>No bookings saved on this device yet.</p><button className="small-button" onClick={() => goToHomeSection("book-driver")}>Request a driver</button></div> : <div className="vayo-guest-booking-list">
              {guestBookings.map((b) => {
                const stages = bookingStages;
                const labels = bookingStageLabels;
                const current = stages.indexOf(b.status);
                const terminal = b.status === "cancelled" || b.status === "declined";
                return <article className="vayo-guest-booking" key={b.id}>
                  <div className="vayo-guest-booking-head"><div><span className="eyebrow">BOOKING #{b.id.slice(0,7).toUpperCase()}</span><h3>{services.find((x) => x.id === b.service_type)?.title ?? b.service_type}</h3></div><span className={`status ${b.status}`}>{labels[b.status] ?? prettyStatus(b.status)}</span></div>
                  <p className="vayo-guest-route"><MapPin size={14}/>{b.pickup} <ArrowRight size={13}/> {b.destination || "Flexible destination"}</p>
                  <p className="section-sub">{b.scheduled_at ? formatDateTime(b.scheduled_at,"Scheduled") : "As soon as possible"} · Requested {formatDate(b.created_at,"Recently")}</p>
                  {!terminal && <div className="vayo-guest-progress">{stages.map((stage,index) => <div className={index <= current ? "vayo-progress-step done" : "vayo-progress-step"} key={stage}><span>{index < current ? "✓" : index + 1}</span><small>{labels[stage]}</small></div>)}</div>}
                  <div className="vayo-guest-booking-meta"><div><small>FARE</small><strong>{b.quoted_fare !== null ? rupees(Number(b.quoted_fare)) : "Awaiting quote"}</strong></div>{b.driver_name && <div><small>DRIVER</small><strong>{b.driver_name}</strong>{b.driver_phone && <a href={`tel:${b.driver_phone}`}>{b.driver_phone}</a>}</div>}</div>
                  {b.status === "quoted" && b.quoted_fare !== null && <div className="vayo-guest-quote-actions"><p>POVAA has shared a fare quote. Would you like to accept it?</p><div><button className="button button-dark" disabled={adminBusyId === b.id} onClick={() => void respondToGuestQuote(b.id,b.tracking_token,true)}>{adminBusyId === b.id ? "Please wait…" : "Accept quote"}</button><button className="small-button" disabled={adminBusyId === b.id} onClick={() => void respondToGuestQuote(b.id,b.tracking_token,false)}>Decline quote</button></div></div>}
                  {b.status === "confirmed" && <p className="vayo-guest-confirmed-note">Your quote is accepted. POVAA is arranging the driver.</p>}
                  {b.status === "completed" && !b.review_submitted && <form className="vayo-guest-review" onSubmit={(event) => { event.preventDefault(); void submitGuestReview(b.id,b.tracking_token); }}>
                    <div><strong>Your trip is complete — how was your experience?</strong><span>Share a rating and feedback. No account needed.</span></div>
                    <label>YOUR RATING<select value={(guestReviewDrafts[b.id]?.rating ?? 5)} onChange={(event) => setGuestReviewDrafts((current) => ({ ...current, [b.id]: { rating: Number(event.target.value), text: current[b.id]?.text ?? "" } }))}><option value={5}>★★★★★ — Excellent</option><option value={4}>★★★★☆ — Very good</option><option value={3}>★★★☆☆ — Good</option><option value={2}>★★☆☆☆ — Fair</option><option value={1}>★☆☆☆☆ — Poor</option></select></label>
                    <label>YOUR FEEDBACK<textarea minLength={8} maxLength={600} rows={3} required placeholder="Tell us how your journey went…" value={guestReviewDrafts[b.id]?.text ?? ""} onChange={(event) => setGuestReviewDrafts((current) => ({ ...current, [b.id]: { rating: current[b.id]?.rating ?? 5, text: event.target.value } }))}/></label>
                    <button className="button button-dark" type="submit" disabled={adminBusyId === b.id}>{adminBusyId === b.id ? "Submitting…" : "Submit review"}</button>
                  </form>}
                  {b.status === "completed" && b.review_submitted && <p className="vayo-guest-confirmed-note">Thank you — your review has been received.</p>}
                </article>;
              })}
            </div>}
          </div>
          <p className="form-hint">Bookings are stored on this device only. Clearing browser data or switching devices will remove access. Keep your booking reference for future recovery options.</p>
        </main>
      )}

      {view === "bookings" && (
        <main className="page-content">
          <div className="page-heading"><div><div className="eyebrow">Your POVAA account</div><h1>My bookings</h1><p className="section-sub">Track requests, review fares and see your trip history.</p></div><button className="button button-dark" onClick={() => go("home")}>New booking <ArrowRight size={14}/></button></div>
          <section className="data-panel vayo-driver-directory">
            <div className="data-panel-head"><div><h3>Meet our drivers</h3><span className="section-sub">Verified POVAA driver partners, with experience and customer ratings.</span></div><span className="vayo-review-verified"><ShieldCheck size={13}/> VERIFIED PARTNERS</span></div>
            {driverDirectory.length === 0 ? <div className="empty-state">No verified driver profiles are available yet.</div> : <div className="vayo-driver-grid">{driverDirectory.map((driver) => <article className="vayo-driver-card" key={driver.user_id}>
              <div className="vayo-driver-avatar">{driver.photo_url ? <img src={driver.photo_url} alt={driver.full_name || "POVAA driver"} /> : <span>{(driver.full_name || "V").trim().charAt(0).toUpperCase()}</span>}</div>
              <div className="vayo-driver-main"><div className="vayo-driver-name">{driver.full_name || "POVAA driver"} <span className="vayo-driver-verified"><ShieldCheck size={12}/> Verified</span></div>
                <div className="vayo-driver-meta"><span>{driver.experience_years} years experience</span><span>★ {Number(driver.rating).toFixed(1)} ({driver.review_count} reviews)</span></div>
                {driver.bio && <p>{driver.bio}</p>}
              </div>
              <div className="vayo-driver-contact">{driver.phone && <><a href={`tel:${driver.phone}`}><Phone size={13}/> Call</a><a href={`https://wa.me/${driver.phone.replace(/[^0-9]/g,"")}`} target="_blank" rel="noreferrer"><MessageCircle size={13}/> WhatsApp</a></>}</div>
            </article>)}</div>}
          </section>
          <div className="data-panel"><div className="data-panel-head"><h3>Booking history</h3><button className="small-button" onClick={() => void refreshBookings()}><Bell size={12}/> Refresh</button></div>
            {loadingBookings ? <div className="empty-state"><Loader2 className="spinner" size={20}/><p>Loading bookings…</p></div> : myBookings.length === 0 ? <div className="empty-state"><span className="empty-icon"><CarFront size={22}/></span><div>No bookings yet</div><p>Your driver requests will appear here.</p></div> : <div className="table-wrap"><table><thead><tr><th>BOOKING</th><th>SERVICE</th><th>JOURNEY</th><th>DATE</th><th>FARE</th><th>STATUS / ACTION</th></tr></thead><tbody>{myBookings.map((b) => <tr key={b.id}><td>#{b.id.slice(0, 7).toUpperCase()}</td><td>{services.find((s) => s.id === b.service_type)?.title ?? b.service_type}{b.duration_hours ? (b.service_type === "full_day" ? ` · ${b.duration_hours / 24} day(s)` : ` · ${b.duration_hours}h`) : ""}</td><td>{b.pickup} → {b.destination || "Flexible"}</td><td>{b.scheduled_at ? new Date(b.scheduled_at).toLocaleString("en-IN", { dateStyle: "medium", timeStyle: "short" }) : "AS SOON AS POSSIBLE"}</td><td>{b.quoted_fare !== null ? rupees(b.quoted_fare) : "Pending"}</td><td>{b.status === "quoted" && b.customer_id === user?.id ? <div className="inline-control"><button className="small-button" disabled={adminBusyId === b.id} onClick={() => void respondToQuote(b.id, true)}>{adminBusyId === b.id ? "Please wait…" : "Accept"}</button><button className="small-button" disabled={adminBusyId === b.id} style={{ background: "#eee", color: "#555" }} onClick={() => void respondToQuote(b.id, false)}>Decline</button></div> : <><span className={`status ${b.status}`}>{prettyStatus(b.status)}</span><BookingProgress status={b.status} /></>}{b.assigned_driver?.[0]?.full_name && <div className="vayo-booking-driver-details"><strong>Driver: {b.assigned_driver[0].full_name}</strong>{b.assigned_driver[0].phone && <a href={`tel:${b.assigned_driver[0].phone}`}><Phone size={11}/> {b.assigned_driver[0].phone}</a>}</div>}{b.status === "completed" && <button className="small-button vayo-receipt-button" onClick={() => setSelectedReceipt(b)} title="Generate digital receipt"><FileText size={12}/> Receipt</button>}</td></tr>)}</tbody></table></div>}
          </div>
          <section className="data-panel vayo-saved-panel">
            <div className="data-panel-head"><div><h3>Saved locations</h3><span className="section-sub">Keep Home, Work and favourite places ready for your next booking.</span></div><span className="vayo-review-verified"><Bookmark size={13}/> PRIVATE TO YOU</span></div>
            <form className="vayo-saved-form" onSubmit={addSavedLocation}>
              <div className="field"><label htmlFor="saved-location-label">LABEL</label><select id="saved-location-label" value={savedLocationLabel} onChange={(e) => setSavedLocationLabel(e.target.value)}><option>Home</option><option>Work</option><option>Favourite</option><option>Family</option><option>Other</option></select></div>
              <div className="field"><label htmlFor="saved-location-address">LOCATION / FULL ADDRESS</label><input id="saved-location-address" value={savedLocationAddress} onChange={(e) => setSavedLocationAddress(e.target.value)} placeholder="Enter a place or complete address" minLength={2} maxLength={240} required /></div>
              <button className="button button-dark" type="submit" disabled={savedLocationBusy || savedLocations.length >= 20}>{savedLocationBusy ? <Loader2 size={14} className="spinner"/> : <Bookmark size={14}/>} Save location</button>
            </form>
            <div className="vayo-saved-list">{savedLocations.length === 0 ? <p className="vayo-saved-empty">No saved places yet. Add your Home or Work address above.</p> : savedLocations.map((location) => <article className="vayo-saved-item" key={location.id}><span className="vayo-saved-icon"><MapPin size={17}/></span><div><strong>{location.label}</strong><p>{location.address}</p></div><button className="small-button vayo-saved-delete" onClick={() => void deleteSavedLocation(location.id)} aria-label={`Delete ${location.label}`} title="Remove saved location"><Trash2 size={13}/></button></article>)}</div>
          </section>
          <div className="dashboard-grid">
            <div className="stat-card"><ClipboardList className="stat-icon" size={19}/><div className="stat-label">Total bookings</div><div className="stat-value">{myBookings.length}</div></div>
            <div className="stat-card"><Clock3 className="stat-icon" size={19}/><div className="stat-label">Awaiting fare</div><div className="stat-value">{myBookings.filter((b) => b.status === "requested").length}</div></div>
            <div className="stat-card"><CheckCircle2 className="stat-icon" size={19}/><div className="stat-label">Quoted fares</div><div className="stat-value">{myBookings.filter((b) => b.quoted_fare !== null).length}</div></div>
          </div>
          <section className="data-panel vayo-support-panel">
            <div className="data-panel-head"><div><h3>Need help with a booking?</h3><span className="section-sub">Contact POVAA support or request a cancellation.</span></div><span className="vayo-review-verified"><ShieldCheck size={13}/> PRIVATE SUPPORT</span></div>
            <form className="vayo-support-form" onSubmit={submitSupportRequest}>
              <div className="field"><label htmlFor="support-type">WHAT DO YOU NEED?</label><select id="support-type" value={supportType} onChange={(e) => { const value = e.target.value as "support" | "issue" | "cancellation"; setSupportType(value); setSupportReason(""); }}><option value="support">General support</option><option value="issue">Report a booking issue</option><option value="cancellation">Request cancellation</option></select></div>
              <div className="field"><label htmlFor="support-booking">RELATED BOOKING {supportType === "cancellation" ? "(REQUIRED)" : "(OPTIONAL)"}</label><select id="support-booking" value={supportBookingId} onChange={(e) => setSupportBookingId(e.target.value)} required={supportType === "cancellation"}><option value="">Select a booking</option>{myBookings.filter((b) => supportType !== "cancellation" || ["requested","quoted","confirmed","assigned"].includes(b.status)).map((b) => <option key={b.id} value={b.id}>#{b.id.slice(0,7).toUpperCase()} · {b.pickup} → {b.destination || "Flexible"}</option>)}</select></div>
              {supportType === "cancellation" && <div className="field"><label htmlFor="support-reason">CANCELLATION REASON</label><select id="support-reason" value={supportReason} onChange={(e) => setSupportReason(e.target.value)} required><option value="">Choose a reason</option><option>Change of plans</option><option>Booked by mistake</option><option>Fare or payment concern</option><option>Driver or scheduling issue</option><option>Other</option></select></div>}
              <div className="field"><label htmlFor="support-subject">SUBJECT</label><input id="support-subject" value={supportSubject} onChange={(e) => setSupportSubject(e.target.value)} minLength={4} maxLength={120} placeholder={supportType === "cancellation" ? "Cancellation request" : "Briefly describe the issue"} required /></div>
              <div className="field support-message-field"><label htmlFor="support-message">MESSAGE</label><textarea id="support-message" value={supportMessage} onChange={(e) => setSupportMessage(e.target.value)} minLength={8} maxLength={1200} rows={4} placeholder="Tell our team how we can help…" required /></div>
              <button className="button button-dark" type="submit" disabled={supportBusy}>{supportBusy ? <Loader2 size={14} className="spinner"/> : <MessageCircle size={14}/>} {supportType === "cancellation" ? "Send cancellation request" : "Send support request"} <ArrowRight size={14}/></button>
            </form>
            <div className="vayo-support-history"><h4>Your support requests</h4>{supportRequests.filter((r) => r.customer_id === user?.id).length === 0 ? <p>No support requests yet.</p> : supportRequests.filter((r) => r.customer_id === user?.id).map((r) => <article className="vayo-support-item" key={r.id}><div><strong>{r.subject}</strong><span>{r.request_type.replaceAll("_"," ")} · {formatDateTime(r.created_at,"Recently submitted")}</span></div><span className={`status ${r.status}`}>{prettyStatus(r.status)}</span>{r.admin_note && <p className="vayo-support-admin-note">POVAA: {r.admin_note}</p>}</article>)}</div>
            <p className="vayo-support-footnote">Cancellation requests are reviewed by the POVAA team. A booking is not cancelled until your request is approved.</p>
          </section>
                    {myBookings.some((b) => b.status === "completed" && !customerReviews.some((r) => r.booking_id === b.id)) && (
            <div className="data-panel vayo-review-form-panel">
              <div className="data-panel-head"><h3>Share your POVAA experience</h3><span className="vayo-review-verified"><ShieldCheck size={13}/> COMPLETED TRIP ONLY</span></div>
              <p className="section-sub">Your review is linked to a completed booking, so visitors can trust it came from a real POVAA customer.</p>
              <form className="vayo-review-form" onSubmit={submitCustomerReview}>
                <div className="field"><label htmlFor="review-booking">SELECT COMPLETED TRIP</label><select id="review-booking" value={reviewBookingId} onChange={(e) => setReviewBookingId(e.target.value)} required><option value="">Choose a trip</option>{myBookings.filter((b) => b.status === "completed" && !customerReviews.some((r) => r.booking_id === b.id)).map((b) => <option key={b.id} value={b.id}>{b.pickup} → {b.destination || "Flexible"} · #{b.id.slice(0, 7).toUpperCase()}</option>)}</select></div>
                <div className="field"><label htmlFor="review-rating">YOUR RATING</label><select id="review-rating" value={reviewRating} onChange={(e) => setReviewRating(Number(e.target.value))}><option value={5}>★★★★★ — Excellent</option><option value={4}>★★★★☆ — Very good</option><option value={3}>★★★☆☆ — Good</option><option value={2}>★★☆☆☆ — Fair</option><option value={1}>★☆☆☆☆ — Poor</option></select></div>
                <div className="field"><label htmlFor="review-message">YOUR FEEDBACK</label><textarea id="review-message" value={reviewText} onChange={(e) => setReviewText(e.target.value)} minLength={8} maxLength={600} rows={4} placeholder="Tell us how your journey went…" required /></div>
                <button className="button button-dark" type="submit" disabled={reviewBusy || !reviewBookingId}>{reviewBusy ? <Loader2 size={14} className="spinner"/> : null} Submit verified review <ArrowRight size={14}/></button>
              </form>
            </div>
          )}
        </main>
      )}

      {view === "driver" && (
        <main className="page-content">
          <div className="page-heading"><div><div className="eyebrow">Partner with POVAA</div><h1>Driver desk</h1><p className="section-sub">Manage your driver application and assigned trips.</p></div><span className="status approved">{profile?.role === "driver" ? "Verified partner" : "Driver application"}</span></div>
          {profile?.role !== "driver" ? <div className="application-card">
            <div className="service-icon"><CarFront size={21}/></div><h2>Drive with POVAA</h2><p>Apply to become a POVAA driver in Mananthavady. Our team will verify your identity and driving documents before activating your driver account.</p>
            <a className="help-contact-card" href="tel:9961441424" aria-label="Call POVAA at 9961441424">
              <span className="help-contact-icon"><Phone size={15}/></span>
              <span><small>CALL POVAA FOR DRIVER ENQUIRIES</small><strong>9961441424</strong></span>
            </a>
            {application ? <><div className={`status ${application.status}`}>{prettyStatus(application.status)}</div><div className="notice"><ShieldCheck size={16}/> Your application is on file. You can use this page to check the review status. Approval is completed by the POVAA admin team.</div></> : <form onSubmit={submitDriverApplication}>
              <div className="field"><label htmlFor="drivername">FULL NAME</label><input id="drivername" value={appName} onChange={(e) => setAppName(e.target.value)} placeholder="Name as on your licence" autoComplete="name" required/></div>
              <div className="field"><label htmlFor="driverphone">PHONE NUMBER</label><input id="driverphone" type="tel" inputMode="tel" autoComplete="tel" value={customerPhone} onChange={(e) => setCustomerPhone(e.target.value)} placeholder="Enter your phone number" maxLength={20} required/></div>
              <div className="field"><label htmlFor="licence">DRIVING LICENCE NUMBER</label><input id="licence" value={licenseNumber} onChange={(e) => setLicenseNumber(e.target.value)} placeholder="Enter your licence number" required/></div>
              <div className="notice"><ShieldCheck size={16}/> Do not upload document photos in this prototype. Secure document upload and verification will be added before pilot launch.</div>
              <button className="button button-dark" type="submit" disabled={applicationBusy}>{applicationBusy ? <Loader2 size={14} className="spinner"/> : null} Submit driver application <ArrowRight size={14}/></button>
            </form>}
          </div> : <>
            <section className="vayo-driver-welcome">
              <div className="vayo-driver-welcome-copy"><span className="vayo-driver-kicker">YOUR DRIVER WORKSPACE</span><h2>Welcome, {profile?.full_name || "POVAA partner"}.</h2><p>Keep your profile up to date and manage every assigned journey from here.</p></div>
              <div className="vayo-driver-welcome-badge"><ShieldCheck size={17}/><span>Verified partner</span></div>
            </section>
            <div className="vayo-driver-kpis">
              <article><span className="vayo-driver-kpi-icon"><Navigation size={17}/></span><small>ACTIVE TRIPS</small><strong>{driverActiveTrips.length}</strong><span>Assigned or in progress</span></article>
              <article><span className="vayo-driver-kpi-icon"><CheckCircle2 size={17}/></span><small>COMPLETED TRIPS</small><strong>{driverCompletedTrips.length}</strong><span>Successfully completed</span></article>
              <article><span className="vayo-driver-kpi-icon"><Wallet size={17}/></span><small>COMPLETED FARE VALUE</small><strong>{rupees(driverCompletedFareValue)}</strong><span>Quoted fares, not payout total</span></article>
            </div>
            <section className="data-panel vayo-driver-profile-editor">
              <div className="data-panel-head"><div><h3>Professional driver profile</h3><span className="section-sub">This information helps customers recognise their assigned driver.</span></div><span className="vayo-driver-verified"><ShieldCheck size={12}/> Verified partner</span></div>
              <div className="vayo-driver-profile-layout">
                <div className="vayo-driver-profile-preview">
                  {(driverPhotoPreview || driverPhotoUrl.trim()) ? <img src={driverPhotoPreview || driverPhotoUrl} alt="Your driver profile"/> : <span className="vayo-driver-avatar-fallback">{(profile?.full_name || "V").trim().charAt(0).toUpperCase()}</span>}
                  <strong>{profile?.full_name || "POVAA driver"}</strong><span>{driverExperience || "0"} years driving experience</span>
                  <small><ShieldCheck size={12}/> POVAA verified driver</small>
                </div>
                <form className="vayo-driver-profile-form" onSubmit={saveDriverProfile}>
                  <div className="field vayo-photo-upload-field">
  <label htmlFor="driver-photo-file">PROFILE PHOTO</label>
  <label className="vayo-photo-upload-control" htmlFor="driver-photo-file">
    <span className="vayo-photo-upload-icon"><Users size={18}/></span>
    <span><strong>{driverPhotoFile ? driverPhotoFile.name : "Choose a photo"}</strong><small>JPG, PNG or WEBP · Maximum 5 MB</small></span>
    <span className="vayo-photo-upload-action">Browse</span>
  </label>
  <input className="vayo-photo-file-input" id="driver-photo-file" type="file" accept="image/jpeg,image/png,image/webp" onChange={(e) => {
    const file = e.target.files?.[0]; if (!file) return;
    if (!["image/jpeg","image/png","image/webp"].includes(file.type) || file.size > 5 * 1024 * 1024) { setNotice("Choose a JPG, PNG or WEBP image up to 5 MB."); e.currentTarget.value = ""; return; }
    setDriverPhotoFile(file); setDriverPhotoPreview(URL.createObjectURL(file));
  }}/>
  {driverPhotoFile && <button type="button" className="small-button" onClick={() => { setDriverPhotoFile(null); setDriverPhotoPreview(""); const input = document.getElementById("driver-photo-file") as HTMLInputElement | null; if (input) input.value = ""; }}>Remove selected photo</button>}
</div>
                  <div className="field"><label htmlFor="driver-experience">YEARS OF DRIVING EXPERIENCE</label><input id="driver-experience" type="number" min="0" max="60" value={driverExperience} onChange={(e) => setDriverExperience(e.target.value)} required/></div>
                  <div className="field"><label htmlFor="driver-bio">ABOUT YOU</label><textarea id="driver-bio" rows={3} maxLength={280} value={driverBio} onChange={(e) => setDriverBio(e.target.value)} placeholder="Introduce yourself to POVAA customers…"/></div>
                  <small className="vayo-driver-form-hint">Use a clear, professional photo and a short introduction. Your name and phone number come from your POVAA account.</small>
                  <button className="button button-dark" type="submit" disabled={driverProfileBusy}>{driverProfileBusy ? <Loader2 size={14} className="spinner"/> : <CheckCircle2 size={14}/>} Save profile</button>
                </form>
              </div>
            </section>
            <section className="data-panel vayo-driver-trips-panel">
              <div className="data-panel-head"><div><h3>My trips</h3><span className="section-sub">View schedules, contact customers and update trip progress.</span></div><button className="small-button" onClick={() => void refreshBookings()}><Navigation size={13}/> Refresh trips</button></div>
              <div className="vayo-driver-trip-filters">
                {[{id:"active",label:"Active"},{id:"assigned",label:"New assignments"},{id:"driver_on_way",label:"On the way"},{id:"in_progress",label:"In progress"},{id:"completed",label:"Completed"},{id:"all",label:"All trips"}].map((item) => <button type="button" key={item.id} className={driverTripFilter === item.id ? "active" : ""} onClick={() => setDriverTripFilter(item.id)}>{item.label}{item.id === "active" ? <b>{driverActiveTrips.length}</b> : item.id === "completed" ? <b>{driverCompletedTrips.length}</b> : null}</button>)}
              </div>
              {visibleDriverTrips.length === 0 ? <div className="empty-state"><span className="empty-icon"><Navigation size={21}/></span><div>{assignedBookings.length === 0 ? "No assigned trips yet" : "No trips in this category"}</div><p>{assignedBookings.length === 0 ? "New trips assigned by POVAA will appear here." : "Choose another filter to see your other trips."}</p></div> : <div className="vayo-driver-trip-list">{visibleDriverTrips.map((b) => <article className="vayo-driver-trip-card" key={b.id}>
                <div className="vayo-driver-trip-top"><div><span className="vayo-driver-trip-id">BOOKING #{b.id.slice(0,7).toUpperCase()}</span><strong>{b.scheduled_at ? new Date(b.scheduled_at).toLocaleString("en-IN",{dateStyle:"medium",timeStyle:"short"}) : "As soon as possible"}</strong></div><span className={`status ${b.status}`}>{prettyStatus(b.status)}</span></div>
                <div className="vayo-driver-trip-route"><div><small>PICKUP</small><strong>{b.pickup}</strong></div><ArrowRight size={17}/><div><small>DESTINATION</small><strong>{b.destination || "Flexible route"}</strong></div></div>
                <div className="vayo-driver-trip-details"><span><CarFront size={14}/>{services.find((item) => item.id === b.service_type)?.title ?? b.service_type}</span><span><Wallet size={14}/>{b.quoted_fare !== null ? rupees(b.quoted_fare) : "Fare not set"}</span><span><Clock3 size={14}/>{b.service_type === "hourly" ? `${b.duration_hours ?? "—"} hours` : b.service_type === "full_day" ? `${b.duration_hours ? b.duration_hours/24 : 1} day(s)` : "One journey"}</span></div>
                <div className="vayo-driver-trip-customer"><div><small>CUSTOMER</small><strong>{b.customer?.[0]?.full_name || b.guest_name || "Customer"}</strong></div>{(b.customer?.[0]?.phone || b.guest_phone) && <a href={`tel:${b.customer?.[0]?.phone || b.guest_phone}`}><Phone size={14}/> Call customer</a>}</div>
                <div className="vayo-driver-trip-actions"><a className="small-button" href={`https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(b.pickup)}`} target="_blank" rel="noreferrer"><MapPin size={13}/> Directions to pickup</a>{b.status === "assigned" ? <button className="small-button" disabled={adminBusyId === b.id} onClick={() => void driverProgress(b.id,"driver_on_way")}>{adminBusyId === b.id ? "Updating…" : "Driver on the way"}</button> : b.status === "driver_on_way" ? <button className="small-button" disabled={adminBusyId === b.id} onClick={() => void driverProgress(b.id,"in_progress")}>{adminBusyId === b.id ? "Updating…" : "Start trip"}</button> : b.status === "in_progress" ? <button className="small-button" disabled={adminBusyId === b.id} onClick={() => void driverProgress(b.id,"completed")}>{adminBusyId === b.id ? "Updating…" : "Complete trip"}</button> : null}</div>
              </article>)}</div>}
            </section>
          </>}
        </main>
      )}

      {view === "admin" && (
        <main className="page-content">
          {profile?.role !== "admin" ? <div className="application-card"><span className="empty-icon"><ShieldCheck size={22}/></span><h2>Admin access required</h2><p>This area is restricted to authorized POVAA administrators. Admin role must be granted securely in the Supabase database.</p></div> : <>
            <div className="page-heading"><div><div className="eyebrow">Operations control</div><h1>Admin dashboard</h1><p className="section-sub">Review requests, set fares and approve driver partners.</p></div><button className="button button-outline" onClick={() => { void refreshBookings(); void refreshAdminData(); void refreshAdminAnalytics(); }}>Refresh data</button></div>
            <div className="admin-metrics-grid">
              <div className="admin-metric-card"><span className="admin-metric-icon"><ClipboardList size={18}/></span><div className="admin-metric-label">Bookings today</div><div className="admin-metric-value">{adminTodayBookings}</div><small>Requests received today</small></div>
              <div className="admin-metric-card"><span className="admin-metric-icon"><Wallet size={18}/></span><div className="admin-metric-label">Monthly revenue</div><div className="admin-metric-value">{rupees(adminMonthRevenue)}</div><small>Completed bookings created this month</small></div>
              <div className="admin-metric-card"><span className="admin-metric-icon"><Users size={18}/></span><div className="admin-metric-label">Active drivers</div><div className="admin-metric-value">{adminActiveDrivers}</div><small>Currently assigned or on a trip</small></div>
              <div className="admin-metric-card"><span className="admin-metric-icon"><AlertCircle size={18}/></span><div className="admin-metric-label">Cancellations</div><div className="admin-metric-value">{adminCancelled}</div><small>All recorded cancellations</small></div>
              <div className="admin-metric-card"><span className="admin-metric-icon"><Clock3 size={18}/></span><div className="admin-metric-label">Pending applications</div><div className="admin-metric-value">{applications.length}</div><small>Awaiting admin review</small></div>
              <div className="admin-metric-card"><span className="admin-metric-icon"><CarFront size={18}/></span><div className="admin-metric-label">Registered drivers</div><div className="admin-metric-value">{drivers.length}</div><small>Approved driver accounts</small></div>
            </div>
            <section className="data-panel vayo-pricing-admin">
              <div className="data-panel-head"><div><h3>Fare estimator pricing</h3><span className="section-sub">Configure the rates used for customer estimates.</span></div><span className="vayo-review-verified"><ShieldCheck size={13}/> ADMIN ONLY</span></div>
              <form className="vayo-pricing-form" onSubmit={savePricingSettings}>
                <div className="field"><label>ONE-WAY BASE FARE (₹) — NOT USED</label><input type="number" min="0" step="1" value={pricingDraft.one_way_base_fare} onChange={(e) => setPricingDraft({...pricingDraft,one_way_base_fare:e.target.value})}/></div>
                <div className="field"><label>RATE PER KM (₹) — STANDARD ₹10</label><input type="number" min="0" step="1" value={pricingDraft.per_km_rate} onChange={(e) => setPricingDraft({...pricingDraft,per_km_rate:e.target.value})}/></div>
                <div className="field"><label>HOURLY RATE (₹)</label><input type="number" min="0" step="1" value={pricingDraft.hourly_rate} onChange={(e) => setPricingDraft({...pricingDraft,hourly_rate:e.target.value})}/></div>
                <div className="field"><label>FULL-DAY RATE (₹)</label><input type="number" min="0" step="1" value={pricingDraft.full_day_rate} onChange={(e) => setPricingDraft({...pricingDraft,full_day_rate:e.target.value})}/></div>
                <div className="field"><label>MINIMUM FARE (₹)</label><input type="number" min="0" step="1" value={pricingDraft.minimum_fare} onChange={(e) => setPricingDraft({...pricingDraft,minimum_fare:e.target.value})}/></div>
                <button className="button button-dark" type="submit" disabled={pricingBusy}>{pricingBusy ? <Loader2 size={14} className="spinner"/> : <CheckCircle2 size={14}/>} Save pricing rules</button>
              </form>
              <p className="vayo-pricing-note">Per-km fare = ₹10/km with a 20 km minimum (₹200). Per-day fare = ₹2,000/day. Petrol and diesel costs are excluded and are not added separately. Final admin quote remains authoritative.</p>
            </section>
            <section className="data-panel vayo-analytics-panel">
              <div className="data-panel-head vayo-analytics-head"><div><h3><BarChart3 size={17}/> Business analytics</h3><span className="admin-panel-caption">Live database reporting · booking creation date</span></div><div className="vayo-analytics-filters">{[{days:7,label:"7D"},{days:30,label:"30D"},{days:90,label:"90D"},{days:365,label:"1Y"}].map((item) => <button key={item.days} className={analyticsDays === item.days ? "active" : ""} onClick={() => setAnalyticsDays(item.days)}>{item.label}</button>)}</div></div>
              {analyticsLoading && !analytics ? <div className="empty-state"><Loader2 className="spinner" size={20}/><p>Loading analytics…</p></div> : analyticsError ? <div className="vayo-analytics-error"><AlertCircle size={16}/><span>{analyticsError}</span><button className="small-button" onClick={() => void refreshAdminAnalytics()}>Retry</button></div> : analytics && <>
                <div className="vayo-analytics-kpis">
                  <article><span>Total bookings</span><strong>{Number(analytics.summary.total_bookings).toLocaleString("en-IN")}</strong><small><ClipboardList size={12}/> All booking requests</small></article>
                  <article><span>Completed trips</span><strong>{Number(analytics.summary.completed_bookings).toLocaleString("en-IN")}</strong><small><CheckCircle2 size={12}/> Successfully completed</small></article>
                  <article><span>Fare value</span><strong>{rupees(Number(analytics.summary.completed_fare_value))}</strong><small><Wallet size={12}/> Completed trips · quoted fares</small></article>
                  <article><span>Cancellation rate</span><strong>{analytics.summary.total_bookings ? (Number(analytics.summary.cancelled_bookings) / Number(analytics.summary.total_bookings) * 100).toFixed(1) : "0.0"}%</strong><small><Percent size={12}/> Cancelled / total bookings</small></article>
                  <article><span>Customers</span><strong>{Number(analytics.summary.unique_customers).toLocaleString("en-IN")}</strong><small><Users size={12}/> Unique customers</small></article>
                  <article><span>Average trip fare</span><strong>{rupees(Number(analytics.summary.average_completed_fare))}</strong><small><TrendingUp size={12}/> Completed bookings</small></article>
                </div>
                <div className="vayo-analytics-grid">
                  <section className="vayo-analytics-chart"><div className="vayo-analytics-subhead"><div><strong>Booking trend</strong><small>Requests and completed trips by day</small></div><span>{analytics.summary.active_bookings} active</span></div>
                    <div className="vayo-analytics-bars" role="img" aria-label="Daily bookings and completed trips">
                      {analytics.daily.map((day) => { const max = Math.max(1, ...analytics.daily.map((entry) => entry.bookings)); return <div className="vayo-analytics-bar-col" key={day.day} title={`${day.day}: ${day.bookings} bookings, ${day.completed} completed`}><div className="vayo-analytics-bar-stack"><i style={{height:`${Math.max(day.bookings ? 5 : 0, day.bookings / max * 100)}%`}}/><b style={{height:`${Math.max(day.completed ? 4 : 0, day.completed / max * 100)}%`}}/></div><small>{analyticsDays <= 7 ? new Date(day.day).toLocaleDateString("en-IN",{weekday:"short"}) : new Date(day.day).toLocaleDateString("en-IN",{day:"numeric",month:"short"})}</small></div>; })}
                    </div><div className="vayo-analytics-legend"><span><i/> Bookings</span><span><i/> Completed</span></div>
                  </section>
                  <section className="vayo-analytics-services"><div className="vayo-analytics-subhead"><div><strong>Service breakdown</strong><small>Bookings by service type</small></div></div>
                    {analytics.services.length ? analytics.services.map((item) => <div className="vayo-analytics-service" key={item.service_type}><div><strong>{services.find((serviceItem) => serviceItem.id === item.service_type)?.title ?? item.service_type}</strong><span>{item.bookings} bookings · {item.completed} completed</span></div><b>{analytics.summary.total_bookings ? Math.round(item.bookings / analytics.summary.total_bookings * 100) : 0}%</b><div className="vayo-analytics-progress"><i style={{width:`${analytics.summary.total_bookings ? item.bookings / analytics.summary.total_bookings * 100 : 0}%`}}/></div></div>) : <p className="vayo-analytics-empty">No service data for this period.</p>}
                  </section>
                </div>
                <section className="vayo-analytics-drivers"><div className="vayo-analytics-subhead"><div><strong>Driver performance</strong><small>Trips assigned during this period</small></div></div>{analytics.drivers.length ? <div className="table-wrap"><table><thead><tr><th>DRIVER</th><th>ASSIGNED</th><th>COMPLETED</th><th>COMPLETED FARE VALUE</th></tr></thead><tbody>{analytics.drivers.map((driver) => <tr key={driver.driver_id}><td>{driver.driver_name}</td><td>{driver.assigned_trips}</td><td>{driver.completed_trips}</td><td>{rupees(Number(driver.fare_value))}</td></tr>)}</tbody></table></div> : <p className="vayo-analytics-empty">No assigned driver trips in this period.</p>}</section>
                <div className="vayo-analytics-footnote">Fare value is calculated from recorded quoted fares on completed bookings; it is not a payment reconciliation or proof of money collected. {analyticsLoading && <span>Updating…</span>}</div>
              </>}
            </section>
            <div className="admin-overview-grid">
              <section className="data-panel admin-trend-panel">
                <div className="data-panel-head"><div><h3>Booking activity</h3><span className="admin-panel-caption">Last 7 days · based on booking creation date</span></div><span className="admin-panel-total">{adminTrend.reduce((sum, day) => sum + day.count, 0)} bookings</span></div>
                <div className="admin-trend-chart" role="img" aria-label="Booking counts for the last seven days">
                  {adminTrend.map((day) => <div className="admin-trend-day" key={day.key}><strong>{day.count}</strong><div className="admin-trend-track"><span style={{ height: `${Math.max(day.count > 0 ? 10 : 3, (day.count / adminTrendMax) * 100)}%` }}/></div><small>{day.label}</small></div>)}
                </div>
              </section>
              <section className="data-panel admin-status-panel">
                <div className="data-panel-head"><h3>Booking snapshot</h3><span className="admin-panel-caption">Current records</span></div>
                <div className="admin-status-list">
                  {(["requested","quoted","confirmed","assigned","driver_on_way","in_progress","completed","declined","cancelled"] as const).map((status) => <div className="admin-status-row" key={status}><span><i className={`admin-status-dot ${status}`}/>{prettyStatus(status)}</span><strong>{bookings.filter((b) => b.status === status).length}</strong></div>)}
                </div>
              </section>
            </div>
            <div className="data-panel" style={{ marginBottom: 22 }}>
              <div className="data-panel-head">
                <div><h3>Booking requests & fare control</h3><span className="section-sub">{filteredAdminBookings.length} shown · {bookings.length} total · {pendingCount} awaiting fare</span></div>
                <button className="small-button" onClick={exportAdminBookings} disabled={filteredAdminBookings.length === 0}><FileText size={13}/> Export CSV</button>
              </div>
              <div className="vayo-admin-booking-filters">
                <div className="field"><label htmlFor="admin-booking-search">SEARCH BOOKINGS</label><input id="admin-booking-search" type="search" value={adminBookingSearch} onChange={(e) => setAdminBookingSearch(e.target.value)} placeholder="Name, phone, booking ID or location"/></div>
                <div className="field"><label htmlFor="admin-booking-status">STATUS</label><select id="admin-booking-status" value={adminBookingStatus} onChange={(e) => setAdminBookingStatus(e.target.value)}><option value="all">All statuses</option>{["requested","quoted","confirmed","assigned","driver_on_way","in_progress","completed","declined","cancelled"].map((status) => <option key={status} value={status}>{prettyStatus(status)}</option>)}</select></div>
                <div className="field"><label htmlFor="admin-booking-service">SERVICE</label><select id="admin-booking-service" value={adminBookingService} onChange={(e) => setAdminBookingService(e.target.value)}><option value="all">All services</option>{services.map((item) => <option key={item.id} value={item.id}>{item.title}</option>)}</select></div>
                <button type="button" className="small-button" onClick={() => { setAdminBookingSearch(""); setAdminBookingStatus("all"); setAdminBookingService("all"); }}>Clear filters</button>
              </div>
              {filteredAdminBookings.length === 0 ? <div className="empty-state">{bookings.length === 0 ? "No booking requests yet." : "No bookings match these filters."}</div> : (
                <div className="table-wrap">
                  <table className="admin-bookings-table" style={{ minWidth: 1260 }} aria-label="Booking requests and fare control">
                    <thead>
                      <tr>
                        <th>BOOKING / RECEIVED</th>
                        <th>CUSTOMER</th>
                        <th>SERVICE</th>
                        <th>JOURNEY</th>
                        <th>SCHEDULED DATE / TIME</th>
                        <th>DURATION</th>
                        <th>STATUS</th>
                        <th>FARE &amp; DRIVER RESERVATION</th>
                        <th>DRIVER</th>
                      </tr>
                    </thead>
                    <tbody>
                      {filteredAdminBookings.map((b) => (
                        <tr key={b.id}>
                          <td>
                            <div style={{ fontWeight: 800, color: "var(--ink)" }}>#{b.id.slice(0, 7).toUpperCase()}</div>
                            <div style={{ marginTop: 5, fontSize: 10, color: "var(--muted)" }}>Received {formatDateTime(b.created_at, "Unknown")}</div>
                          </td>
                          <td>
                            <div style={{ fontWeight: 700, color: "var(--ink)" }}>{b.customer?.[0]?.full_name || b.guest_name || "Customer details unavailable"}</div>
                            {(b.customer?.[0]?.phone || b.guest_phone) ? (
                              <a href={`tel:${b.customer?.[0]?.phone || b.guest_phone}`} style={{ display: "inline-block", marginTop: 5, color: "var(--muted)", textDecoration: "none" }}>
                                <Phone size={11} style={{ display: "inline", verticalAlign: "-2px", marginRight: 4 }} />
                                {b.customer?.[0]?.phone || b.guest_phone}
                              </a>
                            ) : <div style={{ marginTop: 5, fontSize: 10, color: "var(--muted)" }}>Phone not provided</div>}
                          </td>
                          <td>{services.find((s) => s.id === b.service_type)?.title ?? b.service_type}</td>
                          <td>
                            <div style={{ fontWeight: 600 }}>{b.pickup}</div>
                            <div style={{ marginTop: 4, color: "var(--muted)" }}>→ {b.destination || "Flexible / not specified"}</div>
                          </td>
                          <td>
                            <div style={{ fontWeight: 700 }}>{formatDate(b.scheduled_at, "AS SOON AS POSSIBLE")}</div>
                            <div style={{ marginTop: 4, fontSize: 10, color: "var(--muted)" }}>{formatTime(b.scheduled_at, "No fixed time")}</div>
                          </td>
                          <td>
                            {b.service_type === "hourly"
                              ? (b.duration_hours ? `${b.duration_hours} hour${b.duration_hours === 1 ? "" : "s"}` : "Not specified")
                              : b.service_type === "full_day" ? `${b.duration_hours ? b.duration_hours / 24 : 1} day(s)` : "Single journey"}
                          </td>
                          <td><span className={`status ${b.status}`}>{prettyStatus(b.status)}</span></td>
                          <td>
                            {b.status === "requested" ? (
                              <div className="inline-control" style={{ minWidth: 190, flexDirection: "column", alignItems: "stretch" }}>
                                <input aria-label={`Fare in rupees for booking ${b.id.slice(0, 7)}`} type="number" min="1" placeholder="Enter fare (₹)" value={quoteDrafts[b.id] ?? ""} onChange={(e) => setQuoteDrafts({ ...quoteDrafts, [b.id]: e.target.value })} />
                                <select aria-label={`Reserve driver for booking ${b.id.slice(0, 7)}`} value={assignDrafts[b.id] ?? ""} onChange={(e) => setAssignDrafts({ ...assignDrafts, [b.id]: e.target.value })}>
                                  <option value="">Choose approved driver</option>
                                  {drivers.map((d) => <option key={d.id} value={d.id}>{d.full_name || d.phone || d.id.slice(0, 6)}</option>)}
                                </select>
                                <button className="small-button" disabled={adminBusyId === b.id || drivers.length === 0} onClick={() => void quoteAndReserveDriver(b)}>{adminBusyId === b.id ? "Sending…" : "Send Quote & Reserve Driver"}</button>
                              </div>
                            ) : b.quoted_fare !== null ? rupees(b.quoted_fare) : "—"}
                          </td>
                          <td>
                            {b.driver_id ? (
                              <>
                                <div style={{ fontWeight: 700 }}>{b.assigned_driver?.[0]?.full_name || "Assigned"}</div>
                                {b.assigned_driver?.[0]?.phone ? (
                                  <a href={`tel:${b.assigned_driver?.[0]?.phone}`} style={{ display: "inline-block", marginTop: 4, color: "var(--muted)", textDecoration: "none" }}>
                                    <Phone size={11} style={{ display: "inline", verticalAlign: "-2px", marginRight: 4 }} />
                                    {b.assigned_driver?.[0]?.phone}
                                  </a>
                                ) : null}
                              </>
                            ) : b.pending_driver_id ? (
                              <div style={{ fontWeight: 700, color: "var(--muted)" }}>Reserved: {drivers.find((d) => d.id === b.pending_driver_id)?.full_name || "Selected driver"}<small style={{ display: "block", marginTop: 4 }}>Awaiting customer acceptance</small></div>
                            ) : "Not assigned"}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
            <div className="data-panel vayo-admin-support-panel" style={{ marginBottom: 22 }}>
              <div className="data-panel-head"><div><h3>Customer support & cancellation requests</h3><span className="section-sub">{supportRequests.filter((r) => r.status === "open" || r.status === "in_review").length} open requests</span></div></div>
              {supportRequests.length === 0 ? <div className="empty-state">No customer support requests yet.</div> : <div className="vayo-admin-support-list">{supportRequests.map((r) => <article className="vayo-admin-support-item" key={r.id}>
                <div className="vayo-admin-support-top"><div><span className="vayo-support-type">{r.request_type.replaceAll("_"," ")}</span><strong>{r.subject}</strong><small>{formatDateTime(r.created_at,"Recently submitted")} · Booking {r.booking_id ? `#${r.booking_id.slice(0,7).toUpperCase()}` : "—"}</small></div><span className={`status ${r.status}`}>{prettyStatus(r.status)}</span></div>
                {r.reason && <p><b>Reason:</b> {r.reason}</p>}<p>{r.message}</p>
                <textarea aria-label={`Admin response for ${r.subject}`} rows={2} maxLength={600} placeholder="Add a response or internal note…" value={supportNotes[r.id] ?? r.admin_note ?? ""} onChange={(e) => setSupportNotes((current) => ({ ...current, [r.id]: e.target.value }))}/>
                <div className="inline-control"><button className="small-button" disabled={adminBusyId === r.id} onClick={() => void updateSupportRequest(r.id,"in_review")}>In review</button><button className="small-button" disabled={adminBusyId === r.id} onClick={() => void updateSupportRequest(r.id,"resolved")}>{r.request_type === "cancellation" ? "Approve cancellation" : "Resolve"}</button><button className="small-button" style={{ background: "#eee", color: "#555" }} disabled={adminBusyId === r.id} onClick={() => void updateSupportRequest(r.id,"rejected")}>Reject</button></div>
              </article>)}</div>}
            </div>
            <div className="data-panel"><div className="data-panel-head"><h3>Driver applications</h3><span className="status pending">{applications.length} pending</span></div>
              {applications.length === 0 ? <div className="empty-state">No pending driver applications.</div> : <div className="table-wrap"><table><thead><tr><th>APPLICANT</th><th>LICENCE NUMBER</th><th>SUBMITTED</th><th>REVIEW</th></tr></thead><tbody>{applications.map((a) => <tr key={a.id}><td>{a.full_name}</td><td>{a.license_number}</td><td>{new Date(a.created_at).toLocaleDateString("en-IN")}</td><td><div className="inline-control"><button className="small-button" disabled={adminBusyId === a.id} onClick={() => void reviewApplication(a.id, true)}>Approve</button><button className="small-button" style={{ background: "#eee", color: "#555" }} disabled={adminBusyId === a.id} onClick={() => void reviewApplication(a.id, false)}>Reject</button></div></td></tr>)}</tbody></table></div>}
            </div>
          </>}
        </main>
      )}

      <footer className="site-footer footer-showcase" id="site-footer">
        <div className="footer-showcase-links">
          <nav className="footer-column" aria-label="POVAA services">
            <h3>SERVICES</h3>
            <button onClick={() => goToHomeSection("book-driver")}>Book a driver</button>
            <button onClick={() => goToHomeSection("services")}>One-way trips</button>
            <button onClick={() => goToHomeSection("services")}>Hourly bookings</button>
            <button onClick={() => goToHomeSection("services")}>Full-day bookings</button>
          </nav>

          <section className="footer-column footer-showcase-area">
            <h3>SERVICE AREA</h3>
            <p>MANANTHAVADY</p>
            <p>WAYANAD</p>
            <p>KERALA, INDIA</p>
            <span className="footer-column-note">Starting locally, with more journeys ahead.</span>
          </section>

          <nav className="footer-column" aria-label="About POVAA">
            <h3>COMPANY</h3>
            <button onClick={() => goToHomeSection("top")}>About POVAA</button>
            <button onClick={() => go("driver")}>Drive with POVAA</button>
            <button onClick={() => goToHomeSection("help")}>Help &amp; support</button>
            <button onClick={() => goToHomeSection("charges")}>How fares work</button>
          </nav>

          <nav className="footer-column" aria-label="POVAA portals">
            <h3>YOUR POVAA</h3>
            <button onClick={() => user ? go("bookings") : openAuth("signin")}>My bookings</button>
            <button onClick={() => go("tracking")}>My bookings</button>
            <button onClick={() => go("driver")}>Driver portal</button>
            <span className="footer-column-note">Your car. Your journey. Our driver.</span>
          </nav>
        </div>

        <div className="footer-bottom footer-showcase-meta">
          <span>© {new Date().getFullYear()} POVAA. ALL RIGHTS RESERVED.</span>
          <div className="footer-legal-links">
            <Link href="/terms">TERMS &amp; CONDITIONS</Link>
            <Link href="/privacy">PRIVACY POLICY</Link>
          </div>
        </div>

        <div
          className="footer-showcase-stage"
          aria-label="POVAA — your car, your journey, our driver"
          onPointerMove={handleFooterPointerMove}
          onPointerLeave={resetFooterPointer}
          onPointerCancel={resetFooterPointer}
        >
          <span className="footer-stage-caption">MADE FOR THE WAY YOU MOVE</span>

          <div className="footer-floating-car footer-car-sedan" aria-hidden="true">
            <svg viewBox="0 0 440 220" role="presentation">
              <defs>
                <linearGradient id="vayo-sedan-body" x1="0" y1="0" x2="1" y2="1">
                  <stop offset="0" stopColor="#51434d"/><stop offset=".42" stopColor="#211b22"/><stop offset="1" stopColor="#08080b"/>
                </linearGradient>
                <linearGradient id="vayo-sedan-glass" x1="0" y1="0" x2="1" y2="1">
                  <stop offset="0" stopColor="#d8d1da"/><stop offset=".42" stopColor="#8e8a98"/><stop offset="1" stopColor="#343541"/>
                </linearGradient>
              </defs>
              <ellipse cx="222" cy="188" rx="178" ry="15" fill="#24151f" opacity=".18"/>
              <g fill="#101014" stroke="#756a73" strokeWidth="4">
                <circle cx="112" cy="164" r="35"/><circle cx="328" cy="164" r="35"/>
              </g>
              <g fill="#a8a2ab" stroke="#29262d" strokeWidth="5">
                <circle cx="112" cy="164" r="19"/><circle cx="328" cy="164" r="19"/>
              </g>
              <g stroke="#514b55" strokeWidth="3">
                <path d="M112 148v32M96 164h32M328 148v32M312 164h32"/>
              </g>
              <path d="M34 145 49 123Q58 111 82 105l60-17 43-43q13-13 34-13h65q19 0 33 14l43 43 30 10q23 8 32 27l8 28-5 22H365q-4-37-37-37t-37 37H147q-4-37-35-37t-35 37H42Z" fill="url(#vayo-sedan-body)" stroke="#151117" strokeWidth="4" strokeLinejoin="round"/>
              <path d="m153 87 42-41q9-9 25-9h61q13 0 23 11l39 39-92 5Z" fill="url(#vayo-sedan-glass)" stroke="#17141a" strokeWidth="5" strokeLinejoin="round"/>
              <path d="m239 42 8 48M340 86l-102 4" stroke="#34303a" strokeWidth="4"/>
              <path d="M59 125q28-20 61-22M360 111l28 10" fill="none" stroke="#9e929e" strokeWidth="3" opacity=".7"/>
              <path d="M39 141q30-13 54-9l-6 13H41Z" fill="#f4e5cb"/>
              <path d="M384 130q15 2 24 11l-2 8h-26Z" fill="#d1a6a8"/>
              <path d="M174 151h116" stroke="#c4bbc4" strokeWidth="3" opacity=".28"/>
              <path d="M57 160h22M379 160h20" stroke="#09090c" strokeWidth="6"/>
            </svg>
          </div>

          <div className="footer-floating-car footer-car-suv" aria-hidden="true">
            <svg viewBox="0 0 440 220" role="presentation">
              <defs>
                <linearGradient id="vayo-suv-body" x1="0" y1="0" x2="1" y2="1">
                  <stop offset="0" stopColor="#fffdfb"/><stop offset=".48" stopColor="#c7c2c8"/><stop offset="1" stopColor="#78747d"/>
                </linearGradient>
                <linearGradient id="vayo-suv-glass" x1="0" y1="0" x2="1" y2="1">
                  <stop offset="0" stopColor="#bac4ce"/><stop offset="1" stopColor="#454b58"/>
                </linearGradient>
              </defs>
              <ellipse cx="220" cy="190" rx="178" ry="14" fill="#392537" opacity=".18"/>
              <g fill="#141318" stroke="#8d8790" strokeWidth="4">
                <circle cx="107" cy="166" r="34"/><circle cx="330" cy="166" r="34"/>
              </g>
              <g fill="#d4d0d3" stroke="#55515a" strokeWidth="5">
                <circle cx="107" cy="166" r="18"/><circle cx="330" cy="166" r="18"/>
              </g>
              <g stroke="#716b74" strokeWidth="3">
                <path d="M107 151v30M92 166h30M330 151v30M315 166h30"/>
              </g>
              <path d="M26 145 39 117q8-16 30-22l54-13 36-38q12-13 35-13h93q23 0 38 16l39 40 34 9q23 7 31 26l10 30-7 24h-43q-3-36-35-36t-35 36H144q-3-36-37-36t-37 36H33Z" fill="url(#vayo-suv-body)" stroke="#77717b" strokeWidth="4" strokeLinejoin="round"/>
              <path d="m132 81 36-37q9-9 27-9h90q14 0 25 12l32 35-103 7Z" fill="url(#vayo-suv-glass)" stroke="#57515b" strokeWidth="5" strokeLinejoin="round"/>
              <path d="M228 39v51M320 82l-92 8" stroke="#5f5964" strokeWidth="4"/>
              <path d="M80 99h245" stroke="#fff" strokeWidth="3" opacity=".8"/>
              <path d="M37 130q33-17 57-12l-6 15-52 4Z" fill="#fff5dc"/>
              <path d="M380 124q18 3 29 14l-3 11h-34Z" fill="#a95f65"/>
              <path d="M54 154h290" stroke="#55515a" strokeWidth="3" opacity=".65"/>
              <path d="M60 112l-12-16M357 105l11-15" stroke="#48434b" strokeWidth="6" strokeLinecap="round"/>
            </svg>
          </div>

          <div className="footer-floating-car footer-car-hatch" aria-hidden="true">
            <svg viewBox="0 0 440 220" role="presentation">
              <defs>
                <linearGradient id="vayo-hatch-body" x1="0" y1="0" x2="1" y2="1">
                  <stop offset="0" stopColor="#f3e4c9"/><stop offset=".5" stopColor="#aa9588"/><stop offset="1" stopColor="#66554f"/>
                </linearGradient>
                <linearGradient id="vayo-hatch-glass" x1="0" y1="0" x2="1" y2="1">
                  <stop offset="0" stopColor="#c8c3cb"/><stop offset="1" stopColor="#41404a"/>
                </linearGradient>
              </defs>
              <ellipse cx="218" cy="188" rx="172" ry="14" fill="#2e1a23" opacity=".18"/>
              <g fill="#141318" stroke="#817680" strokeWidth="4">
                <circle cx="112" cy="164" r="34"/><circle cx="322" cy="164" r="34"/>
              </g>
              <g fill="#c9c1c1" stroke="#49434a" strokeWidth="5">
                <circle cx="112" cy="164" r="18"/><circle cx="322" cy="164" r="18"/>
              </g>
              <g stroke="#736b71" strokeWidth="3">
                <path d="M112 149v30M97 164h30M322 149v30M307 164h30"/>
              </g>
              <path d="M30 144 43 120q9-15 29-19l54-13 48-48q12-12 34-12h75q19 0 35 13l47 44 28 8q24 7 34 28l9 30-7 24h-40q-3-35-36-35t-36 35H148q-3-35-36-35t-36 35H37Z" fill="url(#vayo-hatch-body)" stroke="#63545a" strokeWidth="4" strokeLinejoin="round"/>
              <path d="m143 84 43-44q8-8 23-8h72q15 0 26 11l39 38-102 10Z" fill="url(#vayo-hatch-glass)" stroke="#594d53" strokeWidth="5" strokeLinejoin="round"/>
              <path d="M243 35v54M346 81l-103 8" stroke="#62565e" strokeWidth="4"/>
              <path d="M55 123q23-15 58-14l-7 18H51Z" fill="#f7e9d4"/>
              <path d="M369 115q22 3 35 17l-3 12h-36Z" fill="#a9585d"/>
              <path d="M58 151h291" stroke="#4d4147" strokeWidth="3" opacity=".5"/>
              <path d="M168 111h100" stroke="#f7eee4" strokeWidth="3" opacity=".25"/>
            </svg>
          </div>

          <div className="footer-showcase-wordmark" aria-hidden="true">POVAA</div>
        </div>
      </footer>

      {selectedReceipt && (
        <div className="vayo-receipt-print-root">
          <article className="vayo-digital-receipt">
            <header className="vayo-receipt-header">
              <div className="vayo-receipt-brand">POVAA<span>.</span></div>
              <div className="vayo-receipt-paid">TRIP COMPLETED</div>
              <p>Thank you for travelling with POVAA</p>
            </header>
            <div className="vayo-receipt-title"><div><small>DIGITAL TRIP RECEIPT</small><h1>Journey receipt</h1></div><div className="vayo-receipt-id">BOOKING ID<strong>#{selectedReceipt.id.slice(0, 7).toUpperCase()}</strong></div></div>
            <div className="vayo-receipt-grid">
              <div><small>PASSENGER</small><strong>{selectedReceipt.customer?.[0]?.full_name || profile?.full_name || "POVAA customer"}</strong></div>
              <div><small>DRIVER</small><strong>{selectedReceipt.assigned_driver?.[0]?.full_name || "Driver details unavailable"}</strong></div>
              <div><small>SERVICE</small><strong>{services.find((s) => s.id === selectedReceipt.service_type)?.title ?? selectedReceipt.service_type}{selectedReceipt.duration_hours ? ` · ${selectedReceipt.duration_hours} hours` : ""}</strong></div>
              <div><small>TRIP DATE</small><strong>{formatDateTime(selectedReceipt.scheduled_at, "On-demand booking")}</strong></div>
            </div>
            <div className="vayo-receipt-route"><small>JOURNEY DETAILS</small><div><span>FROM</span><strong>{selectedReceipt.pickup}</strong></div><div><span>TO</span><strong>{selectedReceipt.destination || "Flexible destination"}</strong></div></div>
            <div className="vayo-receipt-total"><div><small>TOTAL TRIP FARE</small><strong>{selectedReceipt.quoted_fare !== null ? rupees(Number(selectedReceipt.quoted_fare)) : "Fare not recorded"}</strong></div><span>PAID / COMPLETED SERVICE</span></div>
            <footer className="vayo-receipt-footer"><strong>POVAA</strong><span>Move with confidence.</span><small>Receipt generated on {formatDateTime(new Date().toISOString(), "Today")}. This is a digital trip receipt for your records.</small></footer>
            <div className="vayo-receipt-screen-actions"><button className="button button-dark" onClick={() => window.print()}><FileText size={14}/> Print / Save as PDF</button><button className="small-button" onClick={() => setSelectedReceipt(null)}>Close</button></div>
          </article>
        </div>
      )}

      {authOpen && <div className="modal-backdrop" onMouseDown={(e) => { if (e.target === e.currentTarget) setAuthOpen(false); }}>
        <div className="modal">
          <button className="modal-close" aria-label="Close" onClick={() => { setAuthOpen(false); setAuthError(""); setAuthMessage(""); }}><X size={16}/></button>
          <span className="brand-mark"><KeyRound size={20}/></span>
          <h2>Driver &amp; Admin sign in</h2>
          <p>This portal is reserved for approved POVAA drivers and administrators.</p>
          <form onSubmit={submitAuth}>
            {authMode === "signup" && <div className="field"><label htmlFor="username">USERNAME / DISPLAY NAME</label><input id="username" className="input" type="text" autoComplete="name" value={username} onChange={(e) => setUsername(e.target.value)} placeholder="Your name" minLength={2} maxLength={60} required/></div>}
            <div className="field"><label htmlFor="email">EMAIL ADDRESS</label><input id="email" className="input" type="email" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="you@example.com" required/></div>
            <div className="field"><label htmlFor="password">PASSWORD</label><input id="password" className="input" type="password" autoComplete={authMode === "signup" ? "new-password" : "current-password"} value={password} onChange={(e) => setPassword(e.target.value)} placeholder="At least 8 characters" minLength={8} required/></div>
            {authError && <div className="alert error">{authError}</div>}
            {authMessage && <div className="alert success">{authMessage}</div>}
            <button className="button button-dark" type="submit" style={{ width: "100%", marginTop: 7 }} disabled={authBusy}>
              {authBusy ? <Loader2 size={15} className="spinner"/> : <KeyRound size={14}/>} {authMode === "signup" ? "Create account" : "Sign in"} <ArrowRight size={14}/>
            </button>
          </form>
          <p className="form-hint" style={{ marginTop: 12 }}>Need driver access? Contact POVAA to apply and receive your portal credentials.</p>
          <div className="notice"><ShieldCheck size={15}/> Passwords are managed securely. Use the email address issued for your POVAA staff account.</div>
        </div>
      </div>}
    </div>
  );
}
