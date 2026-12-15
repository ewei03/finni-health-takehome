// Parse YYYY-MM-DD as a local date (new Date('2017-03-14') would be UTC
// midnight, which shows as the previous day west of Greenwich).
function parseDate(iso) {
  const [y, m, d] = iso.split('-').map(Number)
  return new Date(y, m - 1, d)
}

export function formatDate(iso) {
  return parseDate(iso).toLocaleDateString(undefined, {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
  })
}

export function ageFrom(iso, today = new Date()) {
  const dob = parseDate(iso)
  let age = today.getFullYear() - dob.getFullYear()
  const beforeBirthday =
    today.getMonth() < dob.getMonth() ||
    (today.getMonth() === dob.getMonth() && today.getDate() < dob.getDate())
  return beforeBirthday ? age - 1 : age
}

export function formatAddress(p) {
  return [p.address_line1, p.address_line2, p.city, `${p.state} ${p.zip}`]
    .filter(Boolean)
    .join(', ')
}

export function fullName(p) {
  return [p.first_name, p.middle_name, p.last_name].filter(Boolean).join(' ')
}
