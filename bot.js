const express = require("express");
const bodyParser = require("body-parser");
const MessagingResponse = require("twilio").twiml.MessagingResponse;

const app = express();
app.use(bodyParser.urlencoded({ extended: false }));

// ─────────────────────────────────────────────────────────────────────────────
// COMPANY INFO  (update if details change)
// ─────────────────────────────────────────────────────────────────────────────
const COMPANY = {
  name:    "Aljamad Logistics",
  address: "16 Street, Tanga, Tanzania",
  phone1:  "+255 759 456 790",
  phone2:  "+255 782 880 246",
  email:   "info@aljamad-logistics.co.tz",
  website: "https://aljamad-logistics.co.tz",
  mapUrl:  "https://maps.google.com/?q=Tanga,Tanzania",
  hours:   "Mon – Sat, 08:00 – 17:00",
};

// ─────────────────────────────────────────────────────────────────────────────
// SERVICES  (key = menu choice)
// ─────────────────────────────────────────────────────────────────────────────
const SERVICES = {
  "1": {
    name: "Point-to-point transportation",
    detail:
      "We provide direct, reliable truck transport between any two points in Tanzania. " +
      "Your goods travel from origin to destination without unnecessary stops. " +
      "Contact us with your route and load details to get a quote.",
  },
  "2": {
    name: "Local cargo",
    detail:
      "We handle cargo movement within Tanzania — city to city, factory to warehouse, " +
      "port to customer. All cargo sizes welcome.",
  },
  "3": {
    name: "Transit cargo (import/export)",
    detail:
      "We transport containerised cargo in and out of the country through Tanzania Port " +
      "Authority (TPA). Experienced with both FCL and LCL shipments.",
  },
  "4": {
    name: "Small goods delivery",
    detail:
      "Need to send smaller packages to different regions within Tanzania? " +
      "We offer affordable small-goods delivery to most destinations countrywide.",
  },
  "5": {
    name: "Cement wholesale",
    detail:
      "We supply cement in bulk from leading manufacturers including Tanga Cement. " +
      "Competitive pricing for contractors, builders, and resellers.",
  },
  "6": {
    name: "Lime wholesale",
    detail:
      "We supply lime in bulk quantities. Suitable for construction, agriculture, " +
      "and industrial use. Contact us for current prices and availability.",
  },
};

// ─────────────────────────────────────────────────────────────────────────────
// SESSION STORE  (swap with Redis in production)
// ─────────────────────────────────────────────────────────────────────────────
const sessions = {};

function getSession(phone) {
  if (!sessions[phone]) resetSession(phone);
  return sessions[phone];
}

function resetSession(phone) {
  sessions[phone] = {
    step:        "welcome",
    quoteName:   null,
    quoteService: null,
  };
}

// ─────────────────────────────────────────────────────────────────────────────
// MESSAGE BUILDERS
// ─────────────────────────────────────────────────────────────────────────────

const WELCOME_MSG =
  `🚛 *Welcome to ${COMPANY.name}!*\n` +
  `Tanzania's trusted logistics partner.\n\n` +
  `What can we help you with?\n\n` +
  `1️⃣ Our Services\n` +
  `2️⃣ Our Location\n` +
  `3️⃣ Contact Us\n` +
  `4️⃣ Request a Quote\n` +
  `5️⃣ About Us\n\n` +
  `_Type a number to choose, or type *menu* at any time to return here._`;

const SERVICE_LIST_MSG =
  `📦 *Our Services*\n\n` +
  Object.entries(SERVICES)
    .map(([k, s]) => `${k}️⃣ ${s.name}`)
    .join("\n") +
  `\n\nReply with a number for more details.`;

const LOCATION_MSG =
  `📍 *Our Location*\n\n` +
  `${COMPANY.address}\n` +
  `${COMPANY.mapUrl}\n\n` +
  `🕐 Office hours: ${COMPANY.hours}`;

const CONTACT_MSG =
  `📞 *Contact Aljamad Logistics*\n\n` +
  `Phone: ${COMPANY.phone1}\n` +
  `Phone: ${COMPANY.phone2}\n` +
  `Email: ${COMPANY.email}\n` +
  `Web:   ${COMPANY.website}\n\n` +
  `We reply during business hours (Mon–Sat, 08:00–17:00).`;

const ABOUT_MSG =
  `🏢 *About Aljamad Logistics*\n\n` +
  `We are a Tanzanian logistics company with 5+ years of experience, ` +
  `headquartered in Tanga. We specialise in freight transport, container ` +
  `handling at TPA, and wholesale supply of cement and lime.\n\n` +
  `*Our values:*\n` +
  `✅ On-time delivery\n` +
  `✅ Safety of your goods\n` +
  `✅ Mutual trust with clients\n` +
  `✅ Daily status communication\n\n` +
  `Past clients include EcocityBuilding Material Co. Ltd, JV Pomy, ` +
  `RADI Service Co. Ltd, TAI Transport Agent, and many more.\n\n` +
  `Visit us: ${COMPANY.website}`;

// ─────────────────────────────────────────────────────────────────────────────
// WEBHOOK
// ─────────────────────────────────────────────────────────────────────────────
app.post("/whatsapp", (req, res) => {
  const from        = req.body.From;
  const incomingMsg = req.body.Body.trim();
  const msgLower    = incomingMsg.toLowerCase();

  const twiml = new MessagingResponse();
  const msg   = twiml.message();

  // Reset keywords — work from any step
  if (["menu", "mwanzo", "nyumbani", "home", "start"].includes(msgLower)) {
    resetSession(from);
  }

  const session = getSession(from);

  // ── WELCOME / MAIN MENU ───────────────────────────────────────────────────
  if (
    session.step === "welcome" ||
    ["hi", "hello", "habari", "hujambo", "salaam", "hey", "sasa"].includes(msgLower)
  ) {
    resetSession(from);
    sessions[from].step = "main_menu";
    msg.body(WELCOME_MSG);

  // ── MAIN MENU CHOICES ─────────────────────────────────────────────────────
  } else if (session.step === "main_menu") {
    if (incomingMsg === "1") {
      sessions[from].step = "service_detail";
      msg.body(SERVICE_LIST_MSG);

    } else if (incomingMsg === "2") {
      msg.body(LOCATION_MSG);
      // Stay on main_menu so user can pick again

    } else if (incomingMsg === "3") {
      msg.body(CONTACT_MSG);

    } else if (incomingMsg === "4") {
      sessions[from].step = "quote_name";
      msg.body(
        "📋 *Request a Free Quote*\n\n" +
        "We'd love to help! Please tell us your *full name* so we can get back to you."
      );

    } else if (incomingMsg === "5") {
      msg.body(ABOUT_MSG);

    } else {
      msg.body("Please reply with a number from 1 to 5, or type *menu* to see the options again.");
    }

  // ── SERVICE DETAIL ────────────────────────────────────────────────────────
  } else if (session.step === "service_detail") {
    const svc = SERVICES[incomingMsg];
    if (!svc) {
      msg.body("Please reply with a number from 1 to 6.\n\n" + SERVICE_LIST_MSG);
    } else {
      msg.body(
        `📦 *${svc.name}*\n\n${svc.detail}\n\n` +
        `_Type *menu* to go back to the main menu, or another number to explore a different service._`
      );
      // Stay on service_detail so they can keep browsing
    }

  // ── QUOTE: NAME ───────────────────────────────────────────────────────────
  } else if (session.step === "quote_name") {
    if (incomingMsg.length < 2) {
      msg.body("Please enter your full name.");
    } else {
      sessions[from].quoteName = incomingMsg;
      sessions[from].step      = "quote_service";
      msg.body(
        `Thanks, *${incomingMsg}*! 👋\n\n` +
        `Which service are you interested in?\n\n` +
        Object.entries(SERVICES)
          .map(([k, s]) => `${k}️⃣ ${s.name}`)
          .join("\n") +
        `\n\nReply with the number.`
      );
    }

  // ── QUOTE: SERVICE ────────────────────────────────────────────────────────
  } else if (session.step === "quote_service") {
    const svc = SERVICES[incomingMsg];
    if (!svc) {
      msg.body("Please reply with a number from 1 to 6 to select a service.");
    } else {
      sessions[from].quoteService = svc.name;
      sessions[from].step         = "quote_details";
      msg.body(
        `Great choice! Please briefly describe your request:\n\n` +
        `• Route / destination\n` +
        `• Quantity or cargo type\n` +
        `• Preferred date (if any)\n\n` +
        `Type it all in one message.`
      );
    }

  // ── QUOTE: DETAILS ────────────────────────────────────────────────────────
  } else if (session.step === "quote_details") {
    const { quoteName, quoteService } = sessions[from];

    // TODO: Save to DB or forward to staff via API / email
    // e.g. await notifyStaff({ phone: from, name: quoteName, service: quoteService, details: incomingMsg })

    console.log(`[QUOTE REQUEST] From: ${from} | Name: ${quoteName} | Service: ${quoteService} | Details: ${incomingMsg}`);

    resetSession(from);
    msg.body(
      `✅ *Quote request received!*\n\n` +
      `*Name:* ${quoteName}\n` +
      `*Service:* ${quoteService}\n` +
      `*Details:* ${incomingMsg}\n\n` +
      `Our team will contact you on *${from}* within 24 hours.\n\n` +
      `Questions? Call us on ${COMPANY.phone1}.\n\n` +
      `_Type *menu* to return to the main menu._`
    );

  // ── FALLBACK ──────────────────────────────────────────────────────────────
  } else {
    resetSession(from);
    sessions[from].step = "main_menu";
    msg.body(WELCOME_MSG);
  }

  res.writeHead(200, { "Content-Type": "text/xml" });
  res.end(twiml.toString());
});

// ─────────────────────────────────────────────────────────────────────────────
// START
// ─────────────────────────────────────────────────────────────────────────────
app.listen(process.env.PORT ||3000, () => console.log("Aljamad Logistics WhatsApp bot running on port 3000 ✅"));