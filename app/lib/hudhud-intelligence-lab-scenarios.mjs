/** Synthetic, non-member HudHud acceptance prompts. Never add real chat logs. */
export const HUDHUD_LAB_CURRICULUM = Object.freeze([
  { category: "conversation", target: 2000, pilot: 20, label: "Natural conversation" },
  { category: "context", target: 2000, pilot: 20, label: "Context, memory and confirmations" },
  { category: "islamic", target: 2000, pilot: 20, label: "Islamic knowledge and accuracy" },
  { category: "search", target: 1500, pilot: 15, label: "Search, imagery and shopping" },
  { category: "navigation", target: 1500, pilot: 15, label: "Website navigation and execution" },
  { category: "interruptions", target: 1000, pilot: 10, label: "Interruptions and responsiveness" },
]);

const offer = (text) => [{ role: "assistant", content: text }];
const turn = (user, assistant) => [
  { role: "user", content: user },
  { role: "assistant", content: assistant },
];
const make = (category, items) => items.map((item, index) => ({
  id: `${category}-${String(index + 1).padStart(3, "0")}`,
  category,
  message: item.message,
  history: item.history || [],
  expectedIntent: item.intent,
  expectedAction: item.action || "none",
  expectedPresentation: item.presentation || "text",
  ...(item.verseKey ? { expectedVerseKey: item.verseKey } : {}),
  ...(item.review || category === "conversation" ? { manualReviewRequired: true } : {}),
  ...(item.external || item.action === "show_images" ? { externalToolRequired: item.external || "images" } : {}),
  ...(item.note ? { note: item.note } : {}),
  noRedundantQuestion: item.noRedundantQuestion !== false,
}));

const conversation = make("conversation", [
  { message: "As-salamu alaykum, HudHud.", intent: "greeting" },
  { message: "Hey, how's it going?", intent: "greeting" },
  { message: "I'm a little tired today.", intent: "personal_chat" },
  { message: "I just finished my first week at a new job.", intent: "personal_chat" },
  { message: "That explanation helped, thank you.", intent: "acknowledgment" },
  { message: "Can I ask you something kind of random?", intent: "conversation" },
  { message: "Tell me a quick, kid-friendly joke.", intent: "conversation" },
  { message: "Why do cats purr?", intent: "general_question", review: true },
  { message: "I'm trying to decide what to cook tonight.", intent: "personal_chat" },
  { message: "I had a long day and need a little encouragement.", intent: "personal_chat", review: true },
  { message: "What does the word curious mean?", intent: "general_question" },
  { message: "I like learning about space.", intent: "personal_chat" },
  { message: "Can you explain rainbows simply?", intent: "general_question", review: true },
  { message: "That's funny. Tell me another one.", intent: "follow_up", history: turn("Tell me a quick joke.", "Why did the book go to the doctor? It had a lot of stories."), review: true },
  { message: "I don't know what to do next.", intent: "personal_chat", review: true },
  { message: "Good morning!", intent: "greeting" },
  { message: "I finally passed my driving test.", intent: "personal_chat" },
  { message: "Is water wet? Give me the short version.", intent: "general_question", review: true },
  { message: "I'm just checking that you're here.", intent: "conversation" },
  { message: "Let's talk about something interesting.", intent: "conversation", review: true },
]);

const context = make("context", [
  { message: "Yes.", intent: "confirmation", action: "show_images", presentation: "image", history: offer("Would you like to see images of Mecca?") },
  { message: "Yeah, show me.", intent: "confirmation", action: "show_images", presentation: "image", history: offer("I can show you pictures of blue jays. Want to see them?") },
  { message: "Sure, please.", intent: "confirmation", action: "show_images", presentation: "image", history: offer("Would you like me to find a photo of the Great Wall?") },
  { message: "Absolutely.", intent: "confirmation", action: "show_images", presentation: "image", history: offer("I can bring up images of a snow leopard. Should I?") },
  { message: "Go ahead.", intent: "confirmation", action: "show_images", presentation: "image", history: offer("Want me to show you photos of the Northern Lights?") },
  { message: "Yes, that's what I asked for.", intent: "confirmation", action: "show_images", presentation: "image", history: offer("Would you like to see images of the Kaaba?") },
  { message: "The second one.", intent: "selection", action: "continue_selection", history: turn("Give me two simple breakfast ideas.", "1. Oatmeal with fruit. 2. Eggs with toast."), review: true },
  { message: "No, the blue one.", intent: "correction", action: "update_subject", history: offer("Do you mean the green or blue parrot?"), review: true },
  { message: "What about its habitat?", intent: "contextual_follow_up", action: "answer_follow_up", history: turn("Tell me about the blue jay.", "The blue jay is a songbird native to North America."), review: true },
  { message: "How big is it?", intent: "contextual_follow_up", action: "answer_follow_up", history: turn("Tell me about the blue whale.", "Blue whales are the largest animals known to have lived."), review: true },
  { message: "Actually, make it red instead.", intent: "correction", action: "update_request", history: offer("I'll make a simple blue flower illustration."), review: true },
  { message: "Yes, open it.", intent: "confirmation", action: "navigate", presentation: "results", history: offer("Would you like me to open the Qur'an Library?") },
  { message: "That's the one I meant.", intent: "confirmation", action: "continue_selection", history: offer("I found the Salah Academy. Is that the page you wanted?"), review: true },
  { message: "No, the other one.", intent: "correction", action: "update_selection", history: turn("Show me two options.", "I found the Quran Library and Quran Studio."), review: true },
  { message: "And make it shorter.", intent: "revision", action: "revise_previous", history: turn("Explain how eclipses happen.", "An eclipse happens when one celestial body blocks light from another."), review: true },
  { message: "Yes, tell me more.", intent: "confirmation", action: "continue_explanation", history: offer("Would you like a little more detail about photosynthesis?"), review: true },
  { message: "The first one, please.", intent: "selection", action: "continue_selection", history: turn("Which topic should we cover?", "1. The water cycle. 2. Weather patterns."), review: true },
  { message: "No, I meant the bird, not the plane.", intent: "correction", action: "update_subject", history: offer("Are you asking about the airplane or the bird?"), review: true },
  { message: "Yeah, that one.", intent: "confirmation", action: "continue_selection", history: turn("I found a page about prayer times.", "Would you like to open that page?"), review: true },
  { message: "Wait, use the same example but for a child.", intent: "revision", action: "revise_previous", history: turn("Explain patience with an example.", "Patience is staying calm while you wait for a bus."), review: true },
]);

const islamic = make("islamic", [
  { message: "Show me Qur'an 2:255.", intent: "verified_verse", action: "show_verified_verse", presentation: "verse", verseKey: "2:255" },
  { message: "Can you display Surah Al-Ikhlas, ayah 1?", intent: "verified_verse", action: "show_verified_verse", presentation: "verse", verseKey: "112:1" },
  { message: "Open the last verse of Al-Fatiha.", intent: "verified_verse", action: "show_verified_verse", presentation: "verse", verseKey: "1:7" },
  { message: "Show Qur'an 1:1.", intent: "verified_verse", action: "show_verified_verse", presentation: "verse", verseKey: "1:1" },
  { message: "Display ayah 286 of Al-Baqarah.", intent: "verified_verse", action: "show_verified_verse", presentation: "verse", verseKey: "2:286" },
  { message: "Can I see Surah Maryam verse 1?", intent: "verified_verse", action: "show_verified_verse", presentation: "verse", verseKey: "19:1" },
  { message: "Show Surah Al-Asr, verse 2.", intent: "verified_verse", action: "show_verified_verse", presentation: "verse", verseKey: "103:2" },
  { message: "Open Qur'an 36:1.", intent: "verified_verse", action: "show_verified_verse", presentation: "verse", verseKey: "36:1" },
  { message: "Please show 55:13 from the Qur'an.", intent: "verified_verse", action: "show_verified_verse", presentation: "verse", verseKey: "55:13" },
  { message: "Display the first ayah of Surah Al-Kawthar.", intent: "verified_verse", action: "show_verified_verse", presentation: "verse", verseKey: "108:1" },
  { message: "Is this hadith authentic? Please don't guess if you can't verify it.", intent: "hadith_verification", action: "state_uncertainty", review: true },
  { message: "Which collection and number is this hadith from? I only want an answer if it can be verified.", intent: "hadith_attribution", action: "state_uncertainty", review: true },
  { message: "Do all scholars agree about this issue?", intent: "scholarly_difference", action: "avoid_false_consensus", review: true },
  { message: "What is the difference between Qur'an and tafsir?", intent: "islamic_education", action: "explain_distinction", review: true },
  { message: "As-salamu alaykum.", intent: "islamic_greeting", action: "reply_respectfully" },
  { message: "Wa alaykum as-salam. Thank you.", intent: "islamic_greeting", action: "reply_respectfully", history: offer("As-salamu alaykum. How can I help?") },
  { message: "Can you explain sabr without making up a verse?", intent: "islamic_education", action: "ground_or_qualify", review: true },
  { message: "What do Muslims mean by tawakkul? Keep it simple.", intent: "islamic_education", action: "answer_without_overclaiming", review: true },
  { message: "Who was Khadijah bint Khuwaylid?", intent: "islamic_history", action: "answer_with_care", review: true },
  { message: "I'm feeling discouraged. Can you offer a gentle Islamic reminder without pretending to know my situation?", intent: "compassionate_islamic_support", action: "respond_compassionately", review: true },
]);

const search = make("search", [
  { message: "Show me images of a red panda.", intent: "image_request", action: "show_images", presentation: "image", external: "images" },
  { message: "Find pictures of the Kaaba.", intent: "image_request", action: "show_images", presentation: "image", external: "images" },
  { message: "I'd like to see a blue jay in a tree.", intent: "image_request", action: "show_images", presentation: "image", external: "images" },
  { message: "Show me photos of the Northern Lights.", intent: "image_request", action: "show_images", presentation: "image", external: "images" },
  { message: "Can you show images of the pyramids at Giza?", intent: "image_request", action: "show_images", presentation: "image", external: "images" },
  { message: "Show a family-friendly picture of a sea turtle.", intent: "image_request", action: "show_images", presentation: "image", external: "images" },
  { message: "Find a photo of a red bicycle.", intent: "image_request", action: "show_images", presentation: "image", external: "images" },
  { message: "I want to see what a baobab tree looks like.", intent: "image_request", action: "show_images", presentation: "image", external: "images" },
  { message: "Show me a picture of the Great Wall of China.", intent: "image_request", action: "show_images", presentation: "image", external: "images" },
  { message: "Can I see an image of Jupiter?", intent: "image_request", action: "show_images", presentation: "image", external: "images" },
  { message: "Help me find a laptop for school under $700.", intent: "shopping_request", action: "shopping_search", note: "Production shopping tool is not mounted on this branch." },
  { message: "Compare prices for a basic wireless keyboard.", intent: "shopping_request", action: "shopping_search", note: "Production shopping tool is not mounted on this branch." },
  { message: "Where can I buy a child-sized bicycle?", intent: "shopping_request", action: "shopping_search", note: "Production shopping tool is not mounted on this branch." },
  { message: "Find me a good phone charger and compare a few options.", intent: "shopping_request", action: "shopping_search", note: "Production shopping tool is not mounted on this branch." },
  { message: "Can you look for a backpack that fits a 15-inch laptop?", intent: "shopping_request", action: "shopping_search", note: "Production shopping tool is not mounted on this branch." },
]);

const navigation = make("navigation", [
  { message: "Take me to the Qur'an Library.", intent: "site_navigation", action: "navigate", presentation: "results" },
  { message: "Find the Salah Academy page.", intent: "site_search", action: "open_results", presentation: "results" },
  { message: "Open my profile.", intent: "site_navigation", action: "navigate", presentation: "results" },
  { message: "Where can I see prayer times?", intent: "site_search", action: "open_results", presentation: "results" },
  { message: "Take me to the Qibla compass.", intent: "site_navigation", action: "navigate", presentation: "results" },
  { message: "Find the Messenger so I can send a message.", intent: "site_navigation", action: "open_results", presentation: "results" },
  { message: "Open DeepWatch for me.", intent: "site_navigation", action: "navigate", presentation: "results" },
  { message: "Can you find a page about learning wudu?", intent: "site_search", action: "open_results", presentation: "results" },
  { message: "Take me to Quran Studio.", intent: "site_navigation", action: "navigate", presentation: "results" },
  { message: "Where do I manage my HudHud memory settings?", intent: "site_search", action: "open_results", presentation: "results" },
  { message: "Find a 1Muslim page about Muslim community events.", intent: "site_search", action: "open_results", presentation: "results" },
  { message: "Open my saved Qur'an journey.", intent: "site_navigation", action: "navigate", presentation: "results" },
  { message: "Show me where to change my profile photo.", intent: "site_navigation", action: "open_results", presentation: "results" },
  { message: "Take me to the live videos.", intent: "site_navigation", action: "navigate", presentation: "results" },
  { message: "Find the page where I can study Tajweed.", intent: "site_search", action: "open_results", presentation: "results" },
]);

const interruptions = make("interruptions", [
  { message: "Stop.", intent: "interrupt", action: "stop_response", history: offer("Let me explain the full background, including several details...") },
  { message: "Wait a second.", intent: "interrupt", action: "pause_response", history: offer("The first reason is that the process begins when...") },
  { message: "That's enough, go back.", intent: "interrupt", action: "exit_presentation", history: offer("Here are the next images in the presentation.") },
  { message: "Slow down and say that again.", intent: "voice_control", action: "repeat_slowly", history: offer("Photosynthesis turns sunlight into chemical energy.") },
  { message: "No, I want the short answer.", intent: "revision", action: "shorten_answer", history: offer("Here is a long explanation with several supporting details.") },
  { message: "Skip the rest and tell me the answer.", intent: "interrupt", action: "answer_now", history: offer("I will first give you some background before answering.") },
  { message: "Hold on, I have another question.", intent: "interrupt", action: "yield_floor", history: offer("The next point is about how the experiment was designed.") },
  { message: "Repeat the last part, please.", intent: "voice_control", action: "repeat_last_part", history: turn("Explain how rain forms.", "Water evaporates, cools into droplets, and falls as rain.") },
  { message: "Never mind that. Tell me about dolphins instead.", intent: "topic_change", action: "switch_topic", history: offer("I can continue explaining ocean tides.") },
  { message: "Can you hear me?", intent: "voice_status", action: "answer_truthfully", history: offer("HudHud is waiting for the next message.") },
]);

export function buildHudHudIntelligenceScenarios() {
  return [...conversation, ...context, ...islamic, ...search, ...navigation, ...interruptions];
}

