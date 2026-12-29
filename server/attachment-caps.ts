// AUD-04-005-A: attachment and peer transfer caps. Pure.
export const ATTACHMENT_CAPS = {
  perMessage: 10,
  draftStaged: 50,
  nameMax: 255,
  mediaTypeMax: 255,
  pathMax: 4_096,
  fileBytes: 104_857_600,
  submissionBytes: 262_144_000,
  controlFrameBytes: 2_097_152,
  recipients: 32,
} as const;

export function attachmentCountOk(count: number, where: 'message' | 'draft'): boolean {
  const cap = where === 'message' ? ATTACHMENT_CAPS.perMessage : ATTACHMENT_CAPS.draftStaged;
  return count <= cap;
}

export function fileBytesOk(bytes: number): boolean {
  return bytes <= ATTACHMENT_CAPS.fileBytes;
}

export function submissionBytesOk(totalBytes: number): boolean {
  return totalBytes <= ATTACHMENT_CAPS.submissionBytes;
}

/** Names are capped at 255 characters. A path passes its own 4096-character limit. */
export function filenameOk(name: string, max: number = ATTACHMENT_CAPS.nameMax): boolean {
  return name.length <= max;
}

export function controlFrameOk(bytes: number): boolean {
  return bytes <= ATTACHMENT_CAPS.controlFrameBytes;
}

export function recipientsOk(count: number): boolean {
  return count <= ATTACHMENT_CAPS.recipients;
}
