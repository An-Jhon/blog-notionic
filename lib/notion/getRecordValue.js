export default function getRecordValue(record) {
  return record?.value?.value ?? record?.value ?? null
}
