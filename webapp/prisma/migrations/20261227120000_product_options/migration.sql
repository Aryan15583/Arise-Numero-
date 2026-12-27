-- Product options managed from Admin → Product Options: product types (moved
-- out of the code into the database, seeded with the existing nine) and
-- admin-defined extra details stored per product in products.attributes.

CREATE TABLE "product_types" (
    "slug" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "singular" TEXT NOT NULL,
    "description" TEXT,
    "beaded" BOOLEAN NOT NULL DEFAULT false,
    "sort_order" INTEGER NOT NULL DEFAULT 0,
    "active" BOOLEAN NOT NULL DEFAULT true,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "product_types_pkey" PRIMARY KEY ("slug")
);

CREATE TABLE "product_attributes" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "options" TEXT NOT NULL DEFAULT '[]',
    "sort_order" INTEGER NOT NULL DEFAULT 0,
    "active" BOOLEAN NOT NULL DEFAULT true,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "product_attributes_pkey" PRIMARY KEY ("id")
);

ALTER TABLE "products" ADD COLUMN "attributes" TEXT NOT NULL DEFAULT '{}';

INSERT INTO "product_types" ("slug", "name", "singular", "description", "beaded", "sort_order") VALUES
  ('bracelets', 'Bracelets', 'Bracelet', 'Handcrafted stretch bracelets strung with natural gemstone beads.', true, 0),
  ('pyramid-bracelets', 'Pyramid Bracelets', 'Pyramid Bracelet', 'Gemstone bead bracelets finished with a pyramid charm.', true, 1),
  ('pendants', 'Pendants', 'Pendant', 'Polished natural stone pendants to wear close every day.', false, 2),
  ('rings', 'Rings', 'Ring', 'Natural gemstone rings in a range of stones.', false, 3),
  ('pencils', '3 Inch Pencils', 'Pencil', 'Six-sided polished crystal points, about 3 inches tall, for your desk, altar or meditation space.', false, 4),
  ('anklets', 'Anklets', 'Anklet', 'Delicate gemstone bead anklets.', true, 5),
  ('rudraksha', 'Rudraksha', 'Rudraksha', 'Natural Rudraksha beads, traditionally worn for prayer and meditation.', false, 6),
  ('bowls-plates', 'Bowls & Plates', 'Bowl / Plate', 'Crystal bowls and plates for display, cleansing and charging your stones.', false, 7),
  ('certificates', 'Certificates', 'Certificate', 'Certificates of authenticity for your crystals.', false, 8)
ON CONFLICT DO NOTHING;
