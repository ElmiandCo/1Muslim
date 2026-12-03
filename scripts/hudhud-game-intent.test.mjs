import test from "node:test";
import assert from "node:assert/strict";
import {isHudHudGameLaunchRequest,HUDHUD_GAME_OPEN_EVENT,HUDHUD_GAME_CONTROL_EVENT} from "../app/lib/hudhud-game-intent.ts";

test("opens only explicitly requested One Muslim game, including guest speech",()=>{
 for(const request of [
  "I want to play the One Muslim game",
  "Play One Muslim game",
  "Open the 1Muslim.Live game",
  "Take me into One Muslim Adventure World",
  "Start Keemy's Adventure",
  "the One Muslim game",
  "Open One-Muslim game"
 ])assert.equal(isHudHudGameLaunchRequest(request),true,request);
});
test("ordinary HudHud questions and denied actions never open a game",()=>{
 for(const request of [
  "Tell me about the One Muslim game",
  "How can I play the One Muslim game?",
  "What is the 1Muslim.Live game?",
  "I don't want to play the One Muslim game",
  "Don't start One Muslim game",
  "Open One Muslim",
  "Open the website 1Muslim.Live",
  "Play a video about the Prophet's life",
  "Show me images of Egypt",
  "Is One Muslim game free?",
  "Who created the One Muslim game?",
  "Explain the one Muslim game"
 ])assert.equal(isHudHudGameLaunchRequest(request),false,request);
});
test("uses isolated game event names (does not hijack search or member nav)",()=>{
 assert.equal(HUDHUD_GAME_OPEN_EVENT,"1muslim:hudhud-game-open");
 assert.equal(HUDHUD_GAME_CONTROL_EVENT,"1muslim:hudhud-game-control");
});
