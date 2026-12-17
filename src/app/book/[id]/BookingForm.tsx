"use client";

import { useMemo, useState } from "react";
import type { Flight, FoodItem, LuggageRule } from "@/db/schema";
import { CLASS_LABEL, TRAVEL_CLASSES, fareFor, isTravelClass, rupees, type TravelClass } from "@/lib/utils";
import { SubmitButton } from "@/components/SubmitButton";
import { CategoryDot } from "@/components/ui";

export type BookingDefaults = { name?: string; mobile?: string; cls?: string; kg?: string };

/**
 * Plain HTML form posted to /api/book. JavaScript only adds the live price
 * summary – the booking itself works even without it.
 */
export function BookingForm({
  flight,
  menu,
  rules,
  error,
  defaults = {},
}: {
  flight: Flight;
  menu: FoodItem[];
  rules: LuggageRule[];
  error?: string;
  defaults?: BookingDefaults;
}) {
  const [travelClass, setTravelClass] = useState<TravelClass>(
    defaults.cls && isTravelClass(defaults.cls) ? defaults.cls : "economy",
  );
  const [checkedKg, setCheckedKg] = useState<number>(Math.max(0, Number(defaults.kg) || 0));
  const [quantities, setQuantities] = useState<Record<number, number>>({});

  const rule = rules.find((r) => r.travelClass === travelClass);
  const allowance = rule?.checkedKg ?? 15;
  const feePerKg = rule?.extraFeePerKg ?? 500;

  const fare = fareFor(flight, travelClass);
  const mealTotal = useMemo(
    () => menu.reduce((sum, item) => sum + (quantities[item.id] ?? 0) * item.price, 0),
    [menu, quantities],
  );
  const luggageFee = checkedKg > allowance ? (checkedKg - allowance) * feePerKg : 0;
  const total = fare + mealTotal + luggageFee;

  function setQty(id: number, value: number) {
    setQuantities((q) => ({ ...q, [id]: Math.min(5, Math.max(0, value)) }));
  }

  return (
    <form method="post" action="/api/book" className="panel p-12 flex flex-col gap-8">
      <input type="hidden" name="flightId" value={flight.id} />

      {error ? <div className="alert-error">{error}</div> : null}

      <div>
        <label htmlFor="passengerName" className="field-label">
          Your full name
        </label>
        <input
          id="passengerName"
          name="passengerName"
          className="field-input"
          placeholder="Vichitar"
          defaultValue={defaults.name || "Vichitar"}
          required
          minLength={2}
          autoComplete="name"
        />
      </div>

      <div>
        <label htmlFor="mobile" className="field-label">
          Mobile number
        </label>
        <input
          id="mobile"
          name="mobile"
          className="field-input"
          placeholder="9876543210"
          defaultValue={defaults.mobile || "9876543210"}
          inputMode="numeric"
          pattern="[0-9]{10}"
          title="10-digit mobile number"
          required
          autoComplete="tel"
        />
      </div>

      <fieldset className="border border-line px-8 py-6">
        <legend className="px-2 text-xl text-navy">Travel class</legend>
        <div className="flex flex-col gap-4">
          {TRAVEL_CLASSES.map((cls) => (
            <label key={cls} className="radio-row">
              <input
                type="radio"
                name="travelClass"
                value={cls}
                checked={travelClass === cls}
                onChange={() => setTravelClass(cls)}
              />
              <span>
                {CLASS_LABEL[cls]} · {rupees(fareFor(flight, cls))}
              </span>
            </label>
          ))}
        </div>
      </fieldset>

      <fieldset className="border border-line px-8 py-6">
        <legend className="px-2 text-xl text-navy">Select food to eat</legend>
        {menu.length === 0 ? (
          <p className="text-muted text-sm">The on-board menu is not available right now.</p>
        ) : (
          <ul className="flex flex-col divide-y divide-line">
            {menu.map((item) => {
              const qty = quantities[item.id] ?? 0;
              return (
                <li key={item.id} className="flex items-center justify-between gap-4 py-3">
                  <div className="flex items-start gap-3">
                    <CategoryDot category={item.category} />
                    <div>
                      <p className="font-bold text-navy">
                        {item.name} <span className="font-medium text-navy-soft">· {rupees(item.price)}</span>
                      </p>
                      {item.description ? <p className="text-sm text-muted">{item.description}</p> : null}
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      className="btn-secondary !px-3 !py-1"
                      onClick={() => setQty(item.id, qty - 1)}
                      aria-label={`Remove one ${item.name}`}
                    >
                      −
                    </button>
                    <input
                      type="number"
                      name={`meal_${item.id}`}
                      className="qty-input"
                      min={0}
                      max={5}
                      value={qty}
                      onChange={(e) => setQty(item.id, Number(e.target.value))}
                      aria-label={`${item.name} quantity`}
                    />
                    <button
                      type="button"
                      className="btn-secondary !px-3 !py-1"
                      onClick={() => setQty(item.id, qty + 1)}
                      aria-label={`Add one ${item.name}`}
                    >
                      +
                    </button>
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </fieldset>

      <fieldset className="border border-line px-8 py-6">
        <legend className="px-2 text-xl text-navy">Luggage</legend>
        <p className="text-sm text-navy-soft mb-4">
          {CLASS_LABEL[travelClass]} includes <strong>{rule?.cabinKg ?? 7} kg cabin</strong> and{" "}
          <strong>{allowance} kg checked</strong> luggage. Extra weight is charged at {rupees(feePerKg)} per
          kg.
        </p>
        <label htmlFor="checkedKg" className="field-label">
          Checked luggage weight (kg)
        </label>
        <input
          id="checkedKg"
          name="checkedKg"
          type="number"
          min={0}
          max={60}
          className="field-input max-w-xs"
          value={checkedKg}
          onChange={(e) => setCheckedKg(Math.max(0, Number(e.target.value) || 0))}
        />
        {luggageFee > 0 ? (
          <p className="mt-3 text-sm font-bold text-orange">
            {checkedKg - allowance} kg over allowance · extra {rupees(luggageFee)}
          </p>
        ) : (
          <p className="mt-3 text-sm text-muted">Within your free allowance.</p>
        )}
      </fieldset>

      <div className="bg-cream border border-line p-6 text-navy">
        <dl className="grid grid-cols-2 gap-y-2 text-sm">
          <dt>{CLASS_LABEL[travelClass]} fare</dt>
          <dd className="text-right font-bold">{rupees(fare)}</dd>
          <dt>Meals</dt>
          <dd className="text-right font-bold">{rupees(mealTotal)}</dd>
          <dt>Extra luggage</dt>
          <dd className="text-right font-bold">{rupees(luggageFee)}</dd>
          <dt className="text-lg font-extrabold pt-3 border-t border-line">Total</dt>
          <dd className="text-right text-lg font-extrabold pt-3 border-t border-line">{rupees(total)}</dd>
        </dl>
      </div>

      <SubmitButton className="btn-primary w-full text-lg" pendingText="Confirming your seat…">
        Confirm booking →
      </SubmitButton>
    </form>
  );
}
