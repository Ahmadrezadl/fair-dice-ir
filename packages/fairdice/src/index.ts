export { FairDice, type FairDiceOptions, type Reveal } from './fairdice.js';
export { FairDicePlayer, type PlayerCheck, type PlayerState } from './player.js';
export {
  PROTOCOL_VERSION,
  DEFAULT_BASE_URL,
  MAX_PLAYER_SEEDS,
  commitmentOf,
  mixClientSeed,
  computeDraw,
  encodeToken,
  decodeToken,
  extractToken,
  validateProof,
  verify,
  replay,
  proofWork,
  appendToLog,
  logCount,
  parseBeaconSeed,
  beaconSeed,
  assertServerSeed,
  assertClientSeed,
  type ProofV1,
  type LogEntry,
  type Meta,
  type Draw,
  type VerifyOptions,
  type VerifyResult,
} from './proof.js';
export {
  OP_CODES,
  SUITS,
  RANKS,
  buildDeck,
  deckSize,
  describeOp,
  executeOp,
  parseDice,
  pickIndices,
  validateOp,
  type OpCode,
  type OpParams,
  type Op,
  type Param,
  type Item,
  type DealResult,
  type OpResult,
} from './ops.js';
export { PRESETS, type Preset, type PresetId } from './presets.js';
export { ByteStream } from './stream.js';
export { sha256, hmacSha256, HmacSha256, Sha256 } from './sha256.js';
export { toHex, fromHex, toBase64Url, fromBase64Url, utf8, randomBytes } from './encoding.js';
export {
  registerCommitment,
  getCommitment,
  getBeacon,
  waitForBeacon,
  beaconRoundAfter,
  BEACON_ROUND_SECONDS,
  shortenToken,
  type OnlineOptions,
  type CommitmentReceipt,
  type BeaconRound,
} from './online.js';
