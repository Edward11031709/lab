ALTER TABLE public.freezer_items
  ADD COLUMN IF NOT EXISTS is_private boolean NOT NULL DEFAULT false;

COMMENT ON COLUMN public.freezer_items.is_private IS
  'When true, item is hidden from lab-wide item search; included in authorized exports.';
