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
      title: "1. Administrator danych",
      paragraphs: [
        "Administratorem danych osobowych jest firma: Krzysztof Czuchra, NIP: 7010701713.",
        "W sprawach dotyczących danych osobowych można pisać na adres contact [at] fintrack.app.",
      ],
    },
    {
      title: "2. Jakie dane przetwarzamy",
      paragraphs: [
        "Dane konta: adres e-mail, identyfikator użytkownika, data utworzenia konta, data ostatniej aktywności oraz ustawienia, np. język i zgody na powiadomienia e-mail.",
        "Dane wprowadzone przez Ciebie w aplikacji: składniki majątku i ich wartości, cele oraz nieruchomości i ich transakcje.",
        "Wiadomości wysłane przez formularz kontaktowy wraz z Twoim adresem e-mail.",
        "Dzienniki techniczne, np. informacje o błędach. Mogą one zawierać skrócony identyfikator użytkownika.",
      ],
    },
    {
      title: "3. Do czego używamy danych",
      paragraphs: [
        "Danych używamy do prowadzenia konta, udostępniania funkcji aplikacji fintrack.app, odpowiadania na wiadomości oraz zapewnienia bezpieczeństwa i poprawnego działania aplikacji.",
        "Nie używamy narzędzi analitycznych ani reklamowych i nie sprzedajemy danych.",
      ],
    },
    {
      title: "4. Usługi zewnętrzne",
      paragraphs: [
        "Google Firebase obsługuje rejestrację i logowanie. Google przetwarza w tym celu m.in. adres e-mail oraz dane techniczne, takie jak adres IP.",
        "Google reCAPTCHA i Firebase App Check pomagają chronić aplikację przed botami. Google może w tym celu przetwarzać dane o urządzeniu, przeglądarce i sposobie korzystania ze strony.",
        "Dane finansowe wprowadzone w aplikacji nie są przekazywane do tych usług.",
      ],
    },
    {
      title: "5. Ciasteczka i pamięć przeglądarki",
      paragraphs: [
        "Aplikacja fintrack.app zapisuje w przeglądarce dane potrzebne do utrzymania zalogowania oraz zapamiętania języka i motywu.",
        "Usługi Google wymienione w punkcie 4 mogą używać własnych ciasteczek do logowania i ochrony przed botami.",
      ],
    },
    {
      title: "6. Przechowywanie i usuwanie danych",
      paragraphs: [
        "Dane konta i dane wprowadzone w aplikacji przechowujemy do czasu usunięcia konta.",
        "Konto możesz usunąć w ustawieniach. Usuwa to dane wprowadzone w aplikacji oraz konto logowania.",
      ],
    },
    {
      title: "7. Twoje prawa",
      paragraphs: [
        "Masz prawo dostępu do swoich danych, ich sprostowania, usunięcia, ograniczenia przetwarzania i przeniesienia, a także prawo sprzeciwu wobec przetwarzania.",
        "Składniki majątku, ich wartości oraz transakcje nieruchomości możesz pobrać w ustawieniach jako plik CSV. W pozostałych sprawach napisz na adres contact [at] fintrack.app.",
        "Masz też prawo złożyć skargę do Prezesa Urzędu Ochrony Danych Osobowych.",
      ],
    },
  ],
};

const privacyEn: LegalDoc = {
  title: "Privacy Policy",
  sections: [
    {
      title: "1. Data controller",
      paragraphs: [
        "The controller of your personal data is: Krzysztof Czuchra, tax ID (NIP): 7010701713.",
        "For any matter concerning personal data, write to contact [at] fintrack.app.",
      ],
    },
    {
      title: "2. What data we process",
      paragraphs: [
        "Account data: e-mail address, user identifier, account creation date, last activity date and settings such as language and e-mail notification preferences.",
        "Data you enter in the application: the components of your wealth and their values, goals, and properties with their transactions.",
        "Messages sent through the contact form, together with your e-mail address.",
        "Technical logs, for example information about errors. They may contain a shortened user identifier.",
      ],
    },
    {
      title: "3. What we use the data for",
      paragraphs: [
        "We use the data to run your account, provide the features of fintrack.app, reply to messages, and keep the application secure and working properly.",
        "We do not use analytics or advertising tools and we do not sell data.",
      ],
    },
    {
      title: "4. External services",
      paragraphs: [
        "Google Firebase handles registration and sign-in. For this purpose Google processes data including your e-mail address and technical data such as your IP address.",
        "Google reCAPTCHA and Firebase App Check help protect the application against bots. For this purpose Google may process data about your device, browser and the way you use the site.",
        "The financial data you enter in the application is not passed to these services.",
      ],
    },
    {
      title: "5. Cookies and browser storage",
      paragraphs: [
        "fintrack.app stores data in your browser that is needed to keep you signed in and to remember your language and theme.",
        "The Google services listed in section 4 may use their own cookies for sign-in and bot protection.",
      ],
    },
    {
      title: "6. Data retention and deletion",
      paragraphs: [
        "We keep account data and the data entered in the application until the account is deleted.",
        "You can delete your account in the settings. This removes the data entered in the application and the sign-in account.",
      ],
    },
    {
      title: "7. Your rights",
      paragraphs: [
        "You have the right to access, rectify, erase, restrict the processing of and port your data, as well as the right to object to its processing.",
        "You can download the components of your wealth, their values and property transactions as a CSV file in the settings. For other requests, write to contact [at] fintrack.app.",
        "You also have the right to lodge a complaint with the President of the Personal Data Protection Office in Poland (UODO).",
      ],
    },
  ],
};

export const LEGAL: Record<"terms" | "privacy", Record<Lang, LegalDoc>> = {
  terms: { pl: termsPl, en: termsEn },
  privacy: { pl: privacyPl, en: privacyEn },
};
