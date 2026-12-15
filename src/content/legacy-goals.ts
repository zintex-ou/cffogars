/**
 * Goals from seasons that are not in the league database (taken from the old league site's scorer tables).
 * `who` is a fragment matched against "name surname" of the current/known players; unmatched players are shown by the given name.
 * 2023-24: the club played as CD Palafolls Veterans (final table). 2024-25: table as of 23 May 2025 (last rounds missing).
 */
export type LegacySeason = { season: string; team: string; note?: string; goals: [who: string, goals: number, display?: string][] };

export const LEGACY_GOALS: LegacySeason[] = [
  { season: "2023-24", team: "CD Palafolls Veterans", goals: [
    ["Molino", 6, "Francisco B. Molino Mañas"], ["Doughazi", 5, "Ridouane Doughazi"], ["Reutsa", 4], ["Boronenko", 4, "Maksym Boronenko"], ["Ben Lahbib", 4, "Mohamed Ben Lahbib"],
    ["Zinchenko", 3], ["Garcia Lazaro", 2, "Pedro García Lázaro"], ["Laari", 1, "Khaled Laari"], ["Red Amos", 1, "Rodrigo Red Amos"], ["Ignatov", 1], ["Zhuravel", 1, "Ievgenii Zhuravel"],
    ["Kravchenko", 1, "Sergiy Kravchenko"], ["Solomatin", 1, "Maxim Solomatin"], ["Rubanov", 1], ["Clarke", 1], ["Farafontov", 1], ["Castro Delgado", 1, "Rubén Castro Delgado"],
  ] },
  { season: "2024-25", team: "CF Fogars Veterans", note: "23/05/2025", goals: [
    ["Shkarlat", 6, "Maksym Shkarlat"], ["Stoiachenko", 4], ["Tiurin", 4], ["Reutsa", 4], ["Skilskyi", 3, "Yan Skilskyi"], ["Boronenko", 2, "Maksym Boronenko"], ["Kravchenko", 2, "Sergiy Kravchenko"],
    ["Ben Lahbib", 1, "Mohamed Ben Lahbib"], ["Clarke", 1], ["Zhuravel", 1, "Ievgenii Zhuravel"], ["Kuno", 1, "Nikita Kuno"], ["Ait Belqass", 1], ["Padaliuk", 1], ["Zelenov", 1], ["Solomatin", 1, "Maxim Solomatin"],
    ["Farafontov", 1], ["Zinchenko", 1], ["Rudenko", 1, "Ivan Rudenko"], ["Hlot", 1],
  ] },
];
