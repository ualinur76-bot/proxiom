import type { Dict } from "./ru";

export const en: Dict = {
  meta: {
    title: "Websites for business",
    description: "Landing pages, business card sites, catalogues and promo sites from {price}. Prices in tenge and roubles, our work and requests without registration",
  },
  nav: { work: "Work", services: "Services and prices", process: "How we work", reviews: "Reviews", faq: "Questions", contacts: "Contacts", menu: "Menu", close: "Close", skip: "Skip to content", language: "Language" },
  hero: { order: "Order a website", work: "Our work", badge: "no registration", facets: "Four types of sites shown on our own projects" },
  work: {
    title: "Four projects you can open and test yourself",
    lead: "These are the team's test projects. Names and contacts inside them are samples",
    tag: "Test project", open: "Open the site", details: "About the project", noDemo: "Demo coming soon",
    tech: "Technologies", type: "Type of site", zoom: "Enlarge the screenshot", next: "Next project", same: "Order a similar site", back: "All work",
  },
  services: {
    title: "Pick a site, the price is known upfront",
    note: "These are starting prices. The total depends on pages, materials and features",
    from: "from", more: "What's included", fits: "Who it suits", includes: "What you get", example: "An example from our work", others: "Other types of sites",
    order: { landing: "Order a landing page", "business-card": "Order a card site", catalog: "Order a catalogue", promo: "Order a promo site" },
    orderAny: "Order this site",
  },
  quiz: {
    title: "Not sure which site you need? Answer 3 questions", badge: "3 questions", start: "Find my site", step: "Question {n} of 3", back: "Back", again: "Start over",
    q: [
      { title: "What do you need to show?", a: [["landing", "One product or service"], ["business-card", "A company or myself as a specialist"], ["catalog", "Many products or services"], ["promo", "An event, a launch or an offer"]] },
      { title: "What should visitors do?", a: [["landing", "Send a request or book"], ["business-card", "Learn about us and call"], ["catalog", "Choose a product and ask about it"], ["promo", "Remember it and share"]] },
      { title: "Where will people come from?", a: [["landing", "From ads"], ["business-card", "By referral or from a business card"], ["catalog", "From search and social media"], ["promo", "From a mailing, a poster or a QR code"]] },
    ],
    result: "Your match: {type}", cta: "Discuss this option",
  },
  process: {
    title: "What happens after your request",
    steps: [
      ["You send a request", "You get a number and a chat link right away"],
      ["We contact you", "In the chat or the way you prefer"],
      ["We discuss the task and price", "Requirements are fixed before work starts"],
      ["We design", "We show it and refine it with you"],
      ["We build the site", "The design becomes working pages"],
      ["We test", "Forms, phones and browsers are checked"],
      ["We publish and hand over", "The site is live, the access is yours"],
    ],
    cta: "Start with step one",
  },
  team: {
    title: "PROXIOM builds sites where customers find the price and the button at once",
    lead: "We are a web development team. We plan, design and code websites for businesses and private clients",
  },
  reviews: {
    title: "Client reviews", empty: "Nothing here yet: we only publish real reviews. Have you worked with us? Yours could be the first",
    write: "Write a review", name: "Name", rating: "Rating", text: "Your review", send: "Send for moderation",
    done: "Thank you! Your review will appear after moderation", stars: "{n} out of 5",
  },
  faq: { title: "Questions and answers" },
  order: {
    title: "Tell us about the site, we reply in a private chat", badge: "no obligation", dialog: "Website request",
    type: "Which site do you need", name: "Name", phone: "Phone", email: "Email", optional: "optional", description: "About the project",
    descriptionHint: "What you do and what the site should include", budget: "Preferred budget", budgetHint: "For example, 30 000 ₸", method: "How should we contact you",
    methods: { phone: "Call", whatsapp: "WhatsApp", telegram: "Telegram", email: "Email" },
    consent: "I agree to the processing of my personal data", consentLink: "Terms", mailConsent: "Send me emails about this request",
    preview: "Show the message", ready: "Your message is ready", readyLead: "Check the text. It is sent only after you press the button",
    copy: "Copy the message", copied: "Copied", edit: "Edit details", send: "Send the request", sending: "Sending",
    done: "Request {number} received", doneLead: "Save the chat link. It shows the status and lets you write to us without a password", openChat: "Open the chat", copyLink: "Copy the link",
    msg: { hello: "Hello! I am interested in {type} from the {team} team. I would like to discuss the details, the price and the timeline.", about: "About the project", budget: "Budget", contact: "Preferred contact" },
  },
  chat: {
    title: "Request {number}", status: "Status", created: "Created", type: "Type of site", messages: "Chat with the team", you: "You", placeholder: "Write a message",
    send: "Send", read: "Read", sent: "Sent", private: "The link to this page is private. Do not share it with strangers",
    payment: "Payment details", paymentHint: "We check payments by hand and confirm them in the chat", copy: "Copy", copied: "Copied", offline: "No connection. Trying again",
  },
  contacts: { title: "Contacts", phone: "Phone", email: "Email", social: "Social media", none: "Write to us through a request, we reply in a private chat", fab: "Quick contact", write: "Send a request" },
  footer: { privacy: "Privacy policy", consent: "Data processing consent", rights: "All rights reserved" },
  status: { new: "New", in_progress: "In progress", waiting: "Waiting for reply", agreement: "Agreement", done: "Completed", cancelled: "Cancelled" },
  errors: {
    validation: "Check the highlighted fields", rate_limited: "Too many attempts. Wait a little and try again", server: "It was not sent. Try again in a minute", network: "No connection. Check your internet",
    name: "Enter a name, at least 2 letters", phone: "Enter the number with its code, for example +7 700 000 00 00", email: "Check the email address", description: "Describe the project, at least 10 characters", consent: "We need your consent to reply", rating: "Choose a rating", body: "Write at least 10 characters", serviceSlug: "Choose a type of site",
  },
  mail: {
    orderTeam: "New request {number}", orderClient: "We received your request {number}", orderClientLead: "We will reply in the private chat. The status is shown there too",
    messageTeam: "New message on request {number}", messageClient: "The team replied on request {number}", statusClient: "Request {number} status: {status}", reviewTeam: "New review to moderate",
    code: "Panel sign-in code: {code}", codeTitle: "Sign-in code", codeLead: "The code is valid for 10 minutes. If this was not you, change your password",
    test: "Email test", testLead: "If you can read this, sending works",
    openPanel: "Open in the panel", openChat: "Open the chat", number: "Number", date: "Date", auto: "You received this because you agreed to notifications about your request",
  },
  legal: {
    updated: "This document describes how this site works",
    privacy: ["Privacy policy", [
      ["What we collect", "Name, phone, email, project description, budget and chat messages. For reviews: name, rating and text"],
      ["Why we need it", "To answer your request, agree on the work and publish a review you sent yourself"],
      ["Where it is stored", "In a cloud database that only the team can access. We never ask for or store bank card data"],
      ["Cookies and browser storage", "The site remembers the language you chose. There are no advertising cookies or trackers"],
      ["How to delete your data", "Ask for it in the request chat. We will delete the request, the messages and your contacts"],
    ]],
    consent: ["Consent to personal data processing", [
      ["What you agree to", "You allow the team to store and use the data from the form to answer your request and do the work"],
      ["Which data", "Name, phone, email, project description, budget and chat messages"],
      ["Term", "The consent is valid until you withdraw it. To do so, write in the request chat"],
      ["Emails", "Email notifications arrive only if you ticked that separately"],
    ]],
  },
};
