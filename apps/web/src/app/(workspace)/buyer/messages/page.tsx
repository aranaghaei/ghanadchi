import { TicketInbox } from "@/components/workspace/TicketInbox";

export default function BuyerMessagesPage() {
  return (
    <TicketInbox
      scope="buyer"
      eyebrow="فضای خریدار · ارتباطات"
      title="پیام‌ها"
      description="آخرین مکالمات پشتیبانی شما. برای مشاهده گفت‌وگو یا ارسال پیام جدید وارد تیکت شوید."
    />
  );
}
