import { TicketInbox } from "@/components/workspace/TicketInbox";

export default function SellerMessagesPage() {
  return (
    <TicketInbox
      scope="seller"
      eyebrow="فضای تأمین‌کننده · ارتباطات"
      title="پیام‌ها"
      description="آخرین مکالمات پشتیبانی و تیکت‌های خریداران مرتبط با فروشگاه شما."
    />
  );
}
