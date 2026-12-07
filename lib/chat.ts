export const chatRoles = ["tenant", "landlord"] as const;

export type ChatRole = (typeof chatRoles)[number];

export const roleLabels: Record<ChatRole, string> = {
  tenant: "Арендатор",
  landlord: "Арендодатель",
};

export function getChatRole(value: string | string[] | undefined): ChatRole {
  const role = Array.isArray(value) ? value[0] : value;
  return chatRoles.includes(role as ChatRole) ? (role as ChatRole) : "tenant";
}

/** Сообщения переписки хранятся «как есть»: от кого они, а не «входящее/исходящее». */
export type ChatMessage = {
  id: string;
  from: ChatRole;
  text: string[];
  time: string;
};

export type ChatGroup = {
  id: string;
  label: string;
  messages: ChatMessage[];
};

/** Все сообщения из макета Figma (узел 2089:7661). Каждый элемент `text` — отдельная строка. */
export const chatGroups: ChatGroup[] = [
  {
    id: "yesterday-1",
    label: "30 октября",
    messages: [
      {
        id: "m1",
        from: "landlord",
        text: [
          "Да, в этом плане лучше полностью быть уверенным в квартире, чтобы не попасть на обман мошенников. Так когда вы говорите планируете переезд?",
        ],
        time: "12:43",
      },
      {
        id: "m2",
        from: "tenant",
        text: ["Я полностью с вами согласна, переезд планируется 20 ноября."],
        time: "15:32",
      },
    ],
  },
  {
    id: "yesterday-2",
    label: "Вчера",
    messages: [
      {
        id: "m3",
        from: "landlord",
        text: ["Супер! Может остались ещё вопросы по квартире?"],
        time: "18:56",
      },
      {
        id: "m4",
        from: "tenant",
        text: ["Вопросов не осталось, меня все устраивает в данном варианте."],
        time: "20:48",
      },
    ],
  },
  {
    id: "today",
    label: "Сегодня",
    messages: [
      {
        id: "m5",
        from: "landlord",
        text: ["Договорились. Жду вас 20 ноября", "в 10:00 на осмотр и передачу ключей."],
        time: "14:20",
      },
      {
        id: "m6",
        from: "tenant",
        text: ["Спасибо, Игорь! Квартиру снимаю.", "До встречи 20 ноября."],
        time: "14:21",
      },
    ],
  },
];

export const botMessageTime = "14:21";

export type Counterpart = {
  name: string;
  initials: string;
  avatar: string | null;
};

/** С кем ведёт переписку тот, кто сейчас смотрит на экран. */
export const counterparts: Record<ChatRole, Counterpart> = {
  // Арендатор переписывается с собственником.
  tenant: { name: "Игорь Петров", initials: "ИП", avatar: "/assets/avatar-tenant.png" },
  // Арендодатель переписывается с арендатором (фото в макете нет — инициалы).
  landlord: { name: "Анна Смирнова", initials: "АС", avatar: null },
};
