// A bootloader may disconnect after accepting the UF2 payload but before the
// host flushes or closes the file. Those failures require device verification;
// they are never proof of a successful flash.
export async function transferUf2(file, firmware) {
  let payloadWritten = false;
  let failure;
  try {
    await file.writeFile(firmware);
    payloadWritten = true;
    await file.sync();
  } catch (error) { failure = error; }
  try { await file.close(); } catch (error) { failure ||= error; }
  if (failure) {
    if (payloadWritten && ['EIO', 'ENODEV', 'ENXIO'].includes(failure.code)) {
      return { state: 'awaiting_verification' };
    }
    throw failure;
  }
  return { state: 'copied' };
}
