// The thinking check's pass condition (Batch 25 D5). Every recorded check must hold.
export function thinkingVerdict(record) {
  return (
    record.openedFirst === false &&
    record.reasonVisible === true &&
    record.reasonMatches === true &&
    record.afterOpenReload === true &&
    record.afterClosedReload === false &&
    record.answerVisible === true &&
    record.savedCollapsed === true
  );
}
