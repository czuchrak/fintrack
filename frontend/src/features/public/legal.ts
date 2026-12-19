import type { Lang } from "@/i18n";

export interface LegalDoc {
  title: string;
  sections: { title: string; paragraphs: string[] }[];
}

const termsPl: LegalDoc = {
  title: "Regulamin",
  sections: [
    { title: "1. Twórca i właściciel", paragraphs: ["Twórcą i właścicielem aplikacji jest firma: Krzysztof Czuchra, NIP: 7010701713."] },
    {
      title: "2. Postanowienia ogólne",
      paragraphs: [
        "Regulamin określa warunki korzystania z aplikacji fintrack.app.",
        "Korzystając z aplikacji fintrack.app użytkownik potwierdza znajomość regulaminu oraz go akceptuje.",
      ],
    },
    {
      title: "3. Warunki korzystania",
      paragraphs: [
        "Korzystanie z aplikacji fintrack.app jest bezpłatne i dostępne od razu po rejestracji.",
        "Dostęp do aplikacji fintrack.app jest możliwy za pomocą Internetu poprzez przeglądarkę internetową na komputerze oraz na urządzeniu mobilnym.",
        "Twórca zastrzega sobie prawo do wprowadzania zmian w aplikacji oraz dodawania nowych funkcjonalności.",
        "Wszelkie aktualizacje aplikacji będą wdrażane po wcześniejszym poinformowaniu Użytkowników o planowanej przerwie technicznej.",
        "Twórca zastrzega sobie prawo do usunięcia konta Użytkownika w sytuacji rażącego naruszenia przez niego regulaminu oraz po 12 miesiącach braku aktywności.",
        "Twórca zastrzega sobie prawo do usunięcia konta Użytkownika w sytuacji, gdy będzie on zakłócał działanie aplikacji fintrack.app lub wykorzystywał ją niezgodnie z przeznaczeniem.",
      ],
    },
    {
      title: "4. Funkcjonalność aplikacji",
      paragraphs: [
        "Aplikacja fintrack.app pozwala na monitorowanie wartości majątku Użytkownika.",
        "Użytkownik ma możliwość podawania/edytowania/usuwania wartości składników swojego majątku (aktywów oraz zobowiązań), a aplikacja na ich podstawie wygeneruje podsumowanie w postaci statystyk oraz wykresów.",
        "Użytkownik ma prawo usunąć konto w aplikacji fintrack.app, co spowoduje wyczyszczenie wszystkich danych wprowadzonych przez niego w aplikacji. Skutkiem będzie także usunięcie wszelkich informacji o tym, że Użytkownik o danym adresie e-mail kiedykolwiek korzystał z aplikacji fintrack.app.",
      ],
    },
    {
      title: "5. Odpowiedzialność",
      paragraphs: [
        "Twórca nie ponosi odpowiedzialności za korzystanie z aplikacji fintrack.app niezgodnie z przeznaczeniem.",
        "Twórca nie gwarantuje, że aplikacja fintrack.app będzie działała bez przerw, błędów i problemów.",
      ],
    },
    {
      title: "6. Reklamacje",
      paragraphs: [
        "Użytkownikowi przysługuje prawo do złożenia zażalenia na działanie aplikacji. Wszelkie skargi oraz propozycje usprawnień należy zgłaszać na adres mailowy contact [at] fintrack.app.",
      ],
    },
    {
      title: "7. Własność intelektualna",
      paragraphs: [
        "Zabrania się kopiowania kodu źródłowego, tekstu oraz grafik ze strony fintrack.app bez zgody Twórcy.",
        "Aplikacja fintrack.app korzysta z fragmentów oprogramowania udostępnionych na podstawie odrębnych licencji.",
      ],
    },
    {
      title: "8. Prywatność",
      paragraphs: [
        "Aplikacja fintrack.app nie udostępnia danych wprowadzonych do aplikacji osobom trzecim bez zgody Użytkownika.",
        "Autoryzację Użytkowników w aplikacji fintrack.app zapewnia Google Firebase.",
      ],
    },
    {
      title: "9. Postanowienia końcowe",
      paragraphs: [
        "Aplikacja fintrack.app zastrzega sobie prawo do edycji niniejszego regulaminu po wcześniejszym poinformowaniu Użytkowników drogą mailową.",
        "Korzystanie z aplikacji fintrack.app po zmianie regulaminu jest równoznaczne z jego akceptacją.",
      ],
    },
  ],
};

const termsEn: LegalDoc = {
  title: "Terms of Service",
  sections: [
    { title: "1. Creator and owner", paragraphs: ["The application is created and owned by: Krzysztof Czuchra, tax ID (NIP): 7010701713."] },
    {
      title: "2. General provisions",
      paragraphs: [
        "These terms set out the conditions of using the fintrack.app application.",
        "By using fintrack.app, the user confirms that they have read and accept these terms.",
      ],
    },
    {
      title: "3. Conditions of use",
      paragraphs: [
        "Using fintrack.app is free of charge and available immediately after registration.",
        "fintrack.app can be accessed over the Internet using a web browser on a computer or a mobile device.",
        "The Creator reserves the right to make changes to the application and to add new features.",
        "All updates to the application will be deployed after informing Users in advance about the planned maintenance break.",
        "The Creator reserves the right to delete a User's account in the event of a gross violation of these terms and after 12 months of inactivity.",
        "The Creator reserves the right to delete a User's account if the User disrupts the operation of fintrack.app or uses it contrary to its intended purpose.",
      ],
    },
    {
      title: "4. Features of the application",
      paragraphs: [
        "fintrack.app allows the User to monitor the value of their assets.",
        "The User can enter, edit and delete the values of the components of their wealth (assets and liabilities), and the application generates a summary in the form of statistics and charts based on them.",
        "The User has the right to delete their fintrack.app account, which removes all data they entered into the application. It also removes any information that a User with the given e-mail address has ever used fintrack.app.",
      ],
    },
    {
      title: "5. Liability",
      paragraphs: [
        "The Creator is not liable for using fintrack.app contrary to its intended purpose.",
        "The Creator does not guarantee that fintrack.app will work without interruptions, errors or problems.",
      ],
    },
    {
      title: "6. Complaints",
      paragraphs: [
        "The User has the right to file a complaint about the operation of the application. All complaints and suggestions for improvements should be sent to contact [at] fintrack.app.",
      ],
    },
    {
      title: "7. Intellectual property",
      paragraphs: [
        "Copying the source code, texts or graphics of fintrack.app without the Creator's consent is prohibited.",
        "fintrack.app uses parts of software made available under separate licences.",
      ],
    },
    {
      title: "8. Privacy",
      paragraphs: [
        "fintrack.app does not share the data entered into the application with third parties without the User's consent.",
        "User authorisation in fintrack.app is provided by Google Firebase.",
      ],
    },
    {
      title: "9. Final provisions",
      paragraphs: [
        "fintrack.app reserves the right to amend these terms after informing Users by e-mail in advance.",
        "Using fintrack.app after the terms have been amended means accepting them.",
      ],
    },
  ],
};

const privacyPl: LegalDoc = {
  title: "Polityka prywatności",
  sections: [
    {
      title: "1. Ciasteczka",
      paragraphs: [
        "Do prawidłowego działania aplikacji fintrack.app wykorzystujemy tzw. ciasteczka. Są to personalne ustawienia potrzebne do zalogowania i korzystania z funkcjonalności aplikacji.",
      ],
    },
    {
      title: "2. Analiza statystyk",
      paragraphs: ["Do analizy statystyk zbierane są anonimowe dane na temat Twojej wizyty. Są to np. witryny, które odwiedziłeś czy czas spędzony na danej podstronie."],
    },
    {
      title: "3. Bezpieczeństwo Twoich danych",
      paragraphs: [
        "Do zarządzania użytkownikami korzystamy z Google Firebase. Po utworzeniu każdemu użytkownikowi konta przydzielany jest anonimowy identyfikator.",
        "Zalecamy korzystanie z adresu e-mail, który nie pozwala na jednoznaczną identyfikację użytkownika.",
        "Dane użytkowników są bezpiecznie przechowywane oraz nie są udostępniane osobom trzecim.",
      ],
    },
  ],
};

const privacyEn: LegalDoc = {
  title: "Privacy Policy",
  sections: [
    {
      title: "1. Cookies",
      paragraphs: [
        "fintrack.app uses cookies to work properly. They are personal settings needed to sign in and to use the features of the application.",
      ],
    },
    {
      title: "2. Analytics",
      paragraphs: ["Anonymous data about your visit is collected for statistical analysis, for example the pages you visited or the time spent on a given page."],
    },
    {
      title: "3. Security of your data",
      paragraphs: [
        "We use Google Firebase to manage users. Each user is assigned an anonymous identifier when their account is created.",
        "We recommend using an e-mail address that does not allow you to be unambiguously identified.",
        "User data is stored securely and is not shared with third parties.",
      ],
    },
  ],
};

export const LEGAL: Record<"terms" | "privacy", Record<Lang, LegalDoc>> = {
  terms: { pl: termsPl, en: termsEn },
  privacy: { pl: privacyPl, en: privacyEn },
};
