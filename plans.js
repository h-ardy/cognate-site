// Every price and AI limit on the website comes from here. The licence server has the same numbers in
// cognate/backend/cognate_accounts/plans.py, and its tests compare the two.
// ai_cents is AI for one computer for a year. It is optional, for the whole plan or not at all.
// ai_requests and assist_steps are a month, for each computer. PROPOSED, 23 Dec 2026: Hardy has not confirmed them.
window.COGNATE_PLANS = /* prices */{
  "ai_cents": 12000,
  "solo": {"cents": 30000, "seats": 1, "max_seats": 1, "extra_cents": null, "ai_requests": 100, "assist_steps": 50},
  "lab": {"cents": 150000, "seats": 5, "max_seats": 25, "extra_cents": 25000, "ai_requests": 100, "assist_steps": 50}
}/* end */;
