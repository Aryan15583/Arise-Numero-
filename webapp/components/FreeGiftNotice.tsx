"use client";

import { useEffect, useState } from "react";
import { useCurrency } from "./CurrencyContext";
import { getPublicConfig, type PublicFreeGift } from "@/lib/public-config";
import { giftForAmount } from "@/lib/free-gift-rules";

// Cart / checkout: the free gift this order earns, and how much more unlocks
// the next one. `amountUsd` is the order value after any coupon, before
// shipping — the same amount the server uses when it saves the order.
export function FreeGiftNotice({ amountUsd }: { amountUsd: number }) {
  const { format } = useCurrency();
  const [tiers, setTiers] = useState<PublicFreeGift[]>([]);
  const [inrRate, setInrRate] = useState(0);

  useEffect(() => {
    getPublicConfig().then((c) => {
      if (!c) return;
      setTiers(c.freeGifts || []);
      setInrRate(c.exchangeRates?.INR || 0);
    });
  }, []);

  if (tiers.length === 0 || !inrRate || !(amountUsd > 0)) return null;
  const amountInr = amountUsd * inrRate;
  const { current, next } = giftForAmount(tiers, amountInr);
  if (!current && !next) return null;
  // Rounded up a cent so "add X more" always really is enough.
  const moreUsd = next ? Math.ceil(((next.minInr - amountInr) / inrRate) * 100) / 100 : 0;

  return (
    <div className="free-gift-notice" role="status">
      {(current?.image || (!current && next?.image)) && (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={(current ?? next)!.image!} alt="" width={44} height={44} className="free-gift-img" />
      )}
      <div>
        {current && (
          <p className="free-gift-current">
            <span aria-hidden="true">🎁 </span>Free gift with this order: <strong>{current.gift}</strong>
          </p>
        )}
        {next && (
          <p className="free-gift-next">
            Add {format(moreUsd)} more to get a free <strong>{next.gift}</strong>{current ? " instead" : ""}.
          </p>
        )}
      </div>
    </div>
  );
}
