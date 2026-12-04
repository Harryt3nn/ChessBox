/* apps/desktop/src/Storage/userAgent.ts */

// Lichess requires a User-Agent naming the app or a contact on every request (API reference, "User-Agent
// header"); Chess.com asks for one so they can reach us before blocking. Only the public repo is named
export const USER_AGENT = "ChessBox (+https://github.com/Harryt3nn/ChessBox)";
