# Frontend UI architecture: templates

Paths are relative to `src/`. The templates use Next.js, TanStack Query and `next-intl`. Use the project's own tools and
names instead where they differ. The rules are in [SKILL.md](SKILL.md).

## 1. New screen: thin page and view

```tsx
// app/orders/page.tsx: no "use client", no logic
import { OrdersView } from "./_components/OrdersView";

export default function OrdersPage() {
  return <OrdersView />;
}
```

```tsx
// app/orders/_components/OrdersView/OrdersView.tsx
"use client";

import { useTranslations } from "next-intl";
import { ErrorState, Skeleton } from "@/components/ui";
import { useOrders } from "@/lib/hooks/orders";
import { openOrders } from "./helpers";

export function OrdersView() {
  const t = useTranslations("orders");
  const { data, isPending, isError, refetch } = useOrders();

  if (isPending) return <Skeleton />;
  if (isError) return <ErrorState onRetry={() => void refetch()} />;

  return (
    <section>
      <h2>{t("title")}</h2>
      <ul>
        {openOrders(data).map((order) => (
          <li key={order.id}>{order.customer}</li>
        ))}
      </ul>
    </section>
  );
}
```

```ts
// app/orders/_components/OrdersView/index.ts
export { OrdersView } from "./OrdersView";
```

Bad: a page with `"use client"`, a request inside `useEffect`, inline text and a hex color.

## 2. Data hooks with a query key factory

```ts
// lib/hooks/orders.ts
"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import type { Order } from "@/contracts/order";
import { api } from "@/lib/api";

/** One factory per domain, general to specific, so a prefix invalidates a whole branch. */
export const orderKeys = {
  all: ["orders"] as const,
  detail: (id: string) => [...orderKeys.all, "detail", id] as const,
};

export function useOrders() {
  return useQuery({ queryKey: orderKeys.all, queryFn: () => api.get<Order[]>("/orders") });
}

export function useCancelOrder() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => api.post<Order>(`/orders/${id}/cancel`),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: orderKeys.all }),
  });
}
```

## 3. Logic out of the component

Bad: filtering and sorting inside JSX.

Good: a named pure function, tested in `helpers.test.ts`.

```ts
// app/orders/_components/OrdersView/helpers.ts
import type { Order } from "@/contracts/order";

/** Orders that still need work, newest first. */
export function openOrders(orders: Order[]): Order[] {
  return orders
    .filter((order) => order.status !== "cancelled" && order.status !== "delivered")
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
}
```

If the component also manages expanded rows, selection or focus, move that into `useOrdersViewState.ts`.

## 4. Promoting a component

`StatusFilter` lives in `app/orders/_components/StatusFilter/`, and the invoices page now needs it.

1. Move the folder to `components/status-filter/`, with its test and styles.
2. Replace its built-in order statuses with an `options` prop. Pass text and callbacks as props too.
3. Change every import to `@/components/status-filter`, and delete the old folder.

Importing it from the orders route instead isn't allowed: routes don't import each other's `_components`.

## 5. Where does this constant go?

| Constant | Home |
| :- | :- |
| Number of loading rows on the orders page | `app/orders/constants.ts` |
| Tab ids used by one editor and its tabs | That editor's `constants.ts` |
| Status order used on two routes | `lib/order-status.ts` |
| Status color | A design system token |
| API address | `lib/api.ts` |
