-- Per-line VAT exemption
-- Items such as outsourced services (e.g. wheel alignment done by another shop)
-- are billed at a price that already includes VAT: they must not be taxed again.
-- 0 = taxed at the document vat_rate (default), 1 = exempt (price used as-is).

ALTER TABLE quote_items ADD COLUMN vat_exempt INTEGER NOT NULL DEFAULT 0;
ALTER TABLE work_order_items ADD COLUMN vat_exempt INTEGER NOT NULL DEFAULT 0;
