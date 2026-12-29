"use client";

import { createContext, useContext, useEffect, useState } from "react";
import { Languages } from "lucide-react";

export type Lang = "en" | "si";

const DICT = {
  en: {
    navHome: "Home",
    navApply: "Apply for Award",
    navTrack: "Track & Upload Receipt",
    registerNow: "Register Now",
    trackShort: "Track",
    activeEdition: "Active Edition",
    step1Title: "1. Choose Your Award Package",
    step1Desc: "Select one of our official award packages below.",
    seatsIncluded: "Includes up to",
    seat: "seat",
    seats: "seats",
    step2Title: "2. Awardee & Business Details",
    step2Desc:
      "Enter the exact name and business details for your award certificate and trophy.",
    fullName: "Full Name (For Certificate) *",
    businessName: "Business / Company Name",
    designation: "Designation / Role",
    awardCategory: "Business Sector / Award Category",
    phone: "Phone Number *",
    whatsapp: "WhatsApp Number",
    sameAsPhone: "Same as phone",
    email: "Email Address (Optional)",
    nic: "NIC / Passport Number (Optional)",
    address: "Full Postal Address *",
    city: "City / District",
    guestCount: "Total Attendees (Including You)",
    notes: "Additional Notes (Optional)",
    stepCustomTitle: "Additional Information",
    stepCustomDesc: "Please answer the ceremony questions below.",
    paymentStepTitle: "Payment Method & Bank Transfer Receipt",
    paymentStepDesc:
      "Pay instantly online via PayHere or transfer to our bank account and attach your payment slip right here.",
    bankTransferTitle: "Manual Bank Transfer + Receipt Upload",
    bankTransferDesc:
      "View our bank details below and upload your bank transfer slip right on this form (or later via your reference code).",
    payHereTitle: "Pay Online (PayHere — LKR)",
    payHereDesc: "Visa, MasterCard, LankaQR, Frimi, Genie — instant confirmation.",
    comingSoon: "Coming Soon",
    bankDetailsHeading: "Bank Account Details for Transfer:",
    inlineReceiptTitle: "Attach Bank Transfer Receipt (Optional — Upload Now or Later)",
    inlineReceiptDesc:
      "Already transferred? Upload a photo, screenshot, or PDF of your bank slip right here. Otherwise leave blank and upload later using your reference code.",
    receiptFileLabel: "Bank Transfer Slip (JPG, PNG, WebP, or PDF)",
    bankRefLabel: "Bank Reference / Slip No. (Optional)",
    transferDateLabel: "Transfer Date",
    totalFee: "Total Award Package Fee",
    submitting: "Submitting...",
    submitPayHere: "Submit & Pay with PayHere",
    submitWithReceipt: "Submit Registration & Receipt",
    submitBankTransfer: "Submit Registration",
    registrationReceived: "Registration Received",
    receiptReceivedBadge: "Receipt Uploaded — Pending Verification",
    thankYou: "Thank you",
    reservedPending: "is reserved pending payment verification.",
    receiptUnderReviewNote:
      "We have received your bank transfer slip! Our team is verifying it now and will confirm your registration shortly.",
    saveRefNote: "Save your reference code to track status or upload your receipt anytime:",
    openTracking: "Open Tracking Page",
    transferStepHeading: "Step 1: Transfer to our Bank Account",
    uploadStepHeading: "Step 2: Upload Your Bank Transfer Slip",
    chooseOption: "Select an option...",
    uploadingFile: "Uploading file...",
    fileUploaded: "Uploaded:",
    trackTitle: "Track Registration & Upload Receipt",
    trackDesc:
      "Enter your Registration Reference Code (e.g. RBEA-2026-0001) to check status or upload your bank slip.",
    refCodeLabel: "Registration Reference Code",
    checkStatus: "Check Status",
    uploadReceiptBtn: "Submit Transfer Receipt",
    uploadingReceipt: "Uploading receipt...",
    uploadReceiptTitle: "Upload Bank Transfer Receipt",
    uploadReceiptDesc:
      "Attach a clear photo, screenshot, or PDF of your bank slip (JPG, PNG, WebP, or PDF).",
  },
  si: {
    navHome: "මුල් පිටුව",
    navApply: "සම්මානය සඳහා ලියාපදිංචි වන්න",
    navTrack: "තත්ත්වය / රිසිට්පත උඩුගත කරන්න",
    registerNow: "ලියාපදිංචි වන්න",
    trackShort: "තත්ත්වය",
    activeEdition: "වත්මන් සම්මාන උළෙල",
    step1Title: "1. ඔබගේ සම්මාන පැකේජය තෝරන්න",
    step1Desc: "පහත නිල සම්මාන පැකේජ අතුරින් ඔබ කැමති පැකේජය තෝරාගන්න.",
    seatsIncluded: "ඇතුළත් ආසන ගණන:",
    seat: "ආසනයක්",
    seats: "ආසන",
    step2Title: "2. සම්මානලාභියාගේ සහ ව්‍යාපාරයේ විස්තර",
    step2Desc:
      "ඔබගේ සම්මානයේ සහ සහතිකයේ මුද්‍රණය කළ යුතු නිවැරදි නම සහ විස්තර ඇතුළත් කරන්න.",
    fullName: "සම්පූර්ණ නම (සහතිකය සඳහා) *",
    businessName: "ව්‍යාපාරයේ / ආයතනයේ නම",
    designation: "තනතුර",
    awardCategory: "ව්‍යාපාර ක්ෂේත්‍රය / සම්මාන අංශය",
    phone: "දුරකථන අංකය *",
    whatsapp: "WhatsApp අංකය",
    sameAsPhone: "දුරකථන අංකයමයි",
    email: "විද්‍යුත් තැපෑල (අත්‍යවශ්‍ය නොවේ)",
    nic: "ජාතික හැඳුනුම්පත් / ගමන් බලපත්‍ර අංකය",
    address: "සම්පූර්ණ ලිපිනය *",
    city: "නගරය / දිස්ත්‍රික්කය",
    guestCount: "සහභාගී වන මුළු ගණන (ඔබද ඇතුළුව)",
    notes: "විශේෂ සටහන් (අත්‍යවශ්‍ය නොවේ)",
    stepCustomTitle: "අමතර විස්තර",
    stepCustomDesc: "කරුණාකර පහත ප්‍රශ්න වලට පිළිතුරු සපයන්න.",
    paymentStepTitle: "ගෙවීම් ක්‍රමය සහ බැංකු රිසිට්පත උඩුගත කිරීම",
    paymentStepDesc:
      "PayHere හරහා මාර්ගගතව ගෙවීම හෝ අපගේ බැංකු ගිණුමට මුදල් බැර කර රිසිට්පත මෙහිම උඩුගත කළ හැක.",
    bankTransferTitle: "බැංකු ගිණුමට මුදල් බැර කිරීම + රිසිට්පත උඩුගත කිරීම",
    bankTransferDesc:
      "පහත බැංකු විස්තර වෙත මුදල් බැර කර රිසිට්පතේ ඡායාරූපය මෙම පෝරමයේම උඩුගත කරන්න (නැතිනම් පසුව උඩුගත කළ හැක).",
    payHereTitle: "මාර්ගගතව ගෙවන්න (PayHere — LKR)",
    payHereDesc: "Visa, MasterCard, LankaQR, Frimi, Genie — ක්ෂණික තහවුරු කිරීම.",
    comingSoon: "ළඟදීම",
    bankDetailsHeading: "මුදල් බැර කළ යුතු බැංකු ගිණුම් විස්තර:",
    inlineReceiptTitle: "බැංකු ගෙවීම් රිසිට්පත උඩුගත කරන්න (දැන් හෝ පසුව)",
    inlineReceiptDesc:
      "ඔබ දැනටමත් මුදල් බැර කර ඇත්නම් රිසිට්පතේ ඡායාරූපය හෝ PDF ගොනුව මෙහි අමුණන්න. තවම ගෙවා නැතිනම් මෙය හිස්ව තබා ලියාපදිංචි වී පසුව උඩුගත කළ හැක.",
    receiptFileLabel: "බැංකු රිසිට්පත (JPG, PNG, WebP හෝ PDF)",
    bankRefLabel: "බැංකු යොමු අංකය / රිසිට් අංකය (විකල්ප)",
    transferDateLabel: "මුදල් බැර කළ දිනය",
    totalFee: "මුළු සම්මාන පැකේජ ගාස්තුව",
    submitting: "යවමින් පවතී...",
    submitPayHere: "ලියාපදිංචි වී PayHere හරහා ගෙවන්න",
    submitWithReceipt: "ලියාපදිංචි වී රිසිට්පත ඉදිරිපත් කරන්න",
    submitBankTransfer: "ලියාපදිංචිය ඉදිරිපත් කරන්න",
    registrationReceived: "ලියාපදිංචිය ලැබුණි",
    receiptReceivedBadge: "රිසිට්පත ලැබුණි — තහවුරු කිරීම සඳහා පොරොත්තුවෙන්",
    thankYou: "ස්තූතියි",
    reservedPending: "සඳහා ඔබගේ ආසනය වෙන් කර ඇත (ගෙවීම තහවුරු වන තුරු).",
    receiptUnderReviewNote:
      "ඔබගේ බැංකු ගෙවීම් රිසිට්පත අප වෙත ලැබුණි! අපගේ කණ්ඩායම එය පරීක්ෂා කර ඉක්මනින් තහවුරු කරනු ඇත.",
    saveRefNote:
      "ඔබගේ ලියාපදිංචි තත්ත්වය පරීක්ෂා කිරීමට හෝ රිසිට්පත උඩුගත කිරීමට මෙම යොමු අංකය සුරකින්න:",
    openTracking: "තත්ත්වය පරීක්ෂා කරන්න",
    transferStepHeading: "පියවර 1: පහත බැංකු ගිණුමට මුදල් බැර කරන්න",
    uploadStepHeading: "පියවර 2: බැංකු රිසිට්පත උඩුගත කරන්න",
    chooseOption: "විකල්පයක් තෝරන්න...",
    uploadingFile: "ගොනුව උඩුගත වෙමින් පවතී...",
    fileUploaded: "උඩුගත කරන ලදී:",
    trackTitle: "ලියාපදිංචි තත්ත්වය පරීක්ෂා කිරීම සහ රිසිට්පත උඩුගත කිරීම",
    trackDesc:
      "ඔබගේ ලියාපදිංචි යොමු අංකය (උදා: RBEA-2026-0001) ඇතුළත් කර තත්ත්වය පරීක්ෂා කරන්න හෝ රිසිට්පත උඩුගත කරන්න.",
    refCodeLabel: "ලියාපදිංචි යොමු අංකය (Reference Code)",
    checkStatus: "තත්ත්වය පරීක්ෂා කරන්න",
    uploadReceiptBtn: "බැංකු රිසිට්පත ඉදිරිපත් කරන්න",
    uploadingReceipt: "රිසිට්පත උඩුගත වෙමින් පවතී...",
    uploadReceiptTitle: "බැංකු ගෙවීම් රිසිට්පත උඩුගත කරන්න",
    uploadReceiptDesc:
      "ඔබගේ බැංකු රිසිට්පතේ පැහැදිලි ඡායාරූපයක්, Screenshot එකක් හෝ PDF ගොනුවක් අමුණන්න.",
  },
} as const;

export type TranslationKey = keyof typeof DICT.en;

interface LanguageContextValue {
  lang: Lang;
  setLang: (lang: Lang) => void;
  t: (key: TranslationKey) => string;
}

const LanguageContext = createContext<LanguageContextValue>({
  lang: "en",
  setLang: () => {},
  t: (key) => DICT.en[key],
});

export function LanguageProvider({ children }: { children: React.ReactNode }) {
  const [lang, setLangState] = useState<Lang>("en");

  useEffect(() => {
    try {
      const urlLang = new URLSearchParams(window.location.search).get("lang");
      if (urlLang === "si" || urlLang === "en") {
        setLangState(urlLang);
        localStorage.setItem("rbea_lang", urlLang);
        return;
      }
      const saved = localStorage.getItem("rbea_lang");
      if (saved === "si" || saved === "en") {
        setLangState(saved);
      }
    } catch {
      // ignore storage errors
    }
  }, []);

  function setLang(next: Lang) {
    setLangState(next);
    try {
      localStorage.setItem("rbea_lang", next);
    } catch {
      // ignore
    }
  }

  return (
    <LanguageContext.Provider
      value={{
        lang,
        setLang,
        t: (key) => DICT[lang][key] ?? DICT.en[key],
      }}
    >
      {children}
    </LanguageContext.Provider>
  );
}

export function useLanguage() {
  return useContext(LanguageContext);
}

export function LanguageToggle({ className = "" }: { className?: string }) {
  const { lang, setLang } = useLanguage();
  return (
    <div
      className={`inline-flex items-center rounded-lg border border-border bg-muted/40 p-0.5 text-xs ${className}`}
      role="group"
      aria-label="Language switcher"
    >
      <span className="px-1.5 text-muted-foreground" aria-hidden="true">
        <Languages className="size-3.5" />
      </span>
      <button
        type="button"
        onClick={() => setLang("en")}
        className={`rounded-md px-2 py-1 font-medium transition-colors ${
          lang === "en"
            ? "bg-background text-foreground shadow-xs"
            : "text-muted-foreground hover:text-foreground"
        }`}
      >
        EN
      </button>
      <button
        type="button"
        onClick={() => setLang("si")}
        className={`rounded-md px-2 py-1 font-medium transition-colors ${
          lang === "si"
            ? "bg-background text-foreground shadow-xs"
            : "text-muted-foreground hover:text-foreground"
        }`}
      >
        සිංහල
      </button>
    </div>
  );
}
