const shared = {
    pielFormNames: { pastWe: 'past · we', presentHe: 'present · masculine singular', futureHe: 'future · he', futureYou: 'future · you', futureShe: 'future · she' },
    pielSuccess: points => `Correct! +${points} points`,
    pielRetry: 'Good try. Study the form, then continue.',
    pielCorrectClassification: 'Classification',
    pielRoot: 'Root',
    pielAssistedPrompt: 'Build the verb from its root and grammar cues: Pi’el · past · first-person plural',
    pielPastFrame: 'אתמול ____',
    pielContextPrompt: 'Complete the sentence from its context:',
    pielIndependentPrompt: 'Write the Hebrew verb that fits the meaning and sentence:',
    pielPresentFrame: 'היום ____',
    pielFutureFrame: 'מחר ____',
    pielStageIdentify: 'STAGE 1 / RECOGNIZE TENSE AND SUBJECT',
    pielStageConstruct: 'STAGE 2 / CONSTRUCT PI’EL FORMS',
    pielPresentCue: 'Present · masculine singular',
    pielFutureCue: 'Future · third-person masculine singular',
    pielIdentifyPrompt: 'Which tense and grammatical agreement does this Pi’el form mark?',
    pielTitle: 'LEVEL 5 / PI’EL',
    pielComplete: 'Pi’el coverage complete!',
    pielNoForms: 'No Pi’el verb forms are available.'
};

const translations = {
    en: {},
    de: {
        pielFormNames: { pastWe: 'Vergangenheit · wir', presentHe: 'Gegenwart · maskulin Singular', futureHe: 'Zukunft · er', futureYou: 'Zukunft · du', futureShe: 'Zukunft · sie' },
        pielSuccess: points => `Richtig! +${points} Punkte`, pielRetry: 'Guter Versuch. Sieh dir die Form an und fahre fort.',
        pielCorrectClassification: 'Bestimmung', pielRoot: 'Wurzel', pielAssistedPrompt: 'Bilde das Verb aus Wurzel und Grammatikhinweisen: Pi’el · Vergangenheit · erste Person Plural',
        pielPastFrame: 'אתמול ____', pielContextPrompt: 'Ergänze den Satz anhand des Kontexts:', pielIndependentPrompt: 'Schreibe das hebräische Verb, das zu Bedeutung und Satz passt:',
        pielPresentFrame: 'היום ____', pielFutureFrame: 'מחר ____', pielStageIdentify: 'STUFE 1 / ZEITFORM UND SUBJEKT ERKENNEN', pielStageConstruct: 'STUFE 2 / PI’EL-FORMEN BILDEN',
        pielPresentCue: 'Gegenwart · maskulin Singular',
        pielFutureCue: 'Zukunft · dritte Person, maskulin Singular',
        pielIdentifyPrompt: 'Welche Zeitform und grammatische Übereinstimmung zeigt diese Pi’el-Form?', pielTitle: 'LEVEL 5 / PI’EL', pielComplete: 'Pi’el-Abdeckung abgeschlossen!', pielNoForms: 'Keine Pi’el-Verbformen verfügbar.'
    },
    es: {
        pielFormNames: { pastWe: 'pasado · nosotros', presentHe: 'presente · masculino singular', futureHe: 'futuro · él', futureYou: 'futuro · tú', futureShe: 'futuro · ella' },
        pielSuccess: points => `¡Correcto! +${points} puntos`, pielRetry: 'Buen intento. Repasa la forma y continúa.',
        pielCorrectClassification: 'Clasificación', pielRoot: 'Raíz', pielAssistedPrompt: 'Forma el verbo con la raíz y las pistas gramaticales: Pi’el · pasado · primera persona plural',
        pielPastFrame: 'אתמול ____', pielContextPrompt: 'Completa la oración según el contexto:', pielIndependentPrompt: 'Escribe el verbo hebreo que encaja con el significado y la oración:',
        pielPresentFrame: 'היום ____', pielFutureFrame: 'מחר ____', pielStageIdentify: 'ETAPA 1 / RECONOCER TIEMPO Y SUJETO', pielStageConstruct: 'ETAPA 2 / FORMAR VERBOS PI’EL',
        pielPresentCue: 'Presente · masculino singular',
        pielFutureCue: 'Futuro · tercera persona, masculino singular',
        pielIdentifyPrompt: '¿Qué tiempo y concordancia gramatical marca esta forma Pi’el?', pielTitle: 'NIVEL 5 / PI’EL', pielComplete: '¡Cobertura de Pi’el completada!', pielNoForms: 'No hay formas verbales Pi’el disponibles.'
    },
    ru: {
        pielFormNames: { pastWe: 'прошедшее · мы', presentHe: 'настоящее · мужской род, ед. ч.', futureHe: 'будущее · он', futureYou: 'будущее · ты', futureShe: 'будущее · она' },
        pielSuccess: points => `Верно! +${points} очков`, pielRetry: 'Хорошая попытка. Изучите форму и продолжайте.',
        pielCorrectClassification: 'Грамматическая форма', pielRoot: 'Корень', pielAssistedPrompt: 'Составьте глагол по корню и грамматическим подсказкам: פיעל · прошедшее время · первое лицо множественного числа',
        pielPastFrame: 'אתמול ____', pielContextPrompt: 'Заполните пропуск по контексту:', pielIndependentPrompt: 'Напишите подходящий по смыслу и контексту глагол на иврите:',
        pielPresentFrame: 'היום ____', pielFutureFrame: 'מחר ____', pielStageIdentify: 'ЭТАП 1 / ОПРЕДЕЛИТЕ ВРЕМЯ И ПОДЛЕЖАЩЕЕ', pielStageConstruct: 'ЭТАП 2 / ОБРАЗУЙТЕ ФОРМЫ ПИЭЛЬ',
        pielPresentCue: 'Настоящее время · мужской род, единственное число',
        pielFutureCue: 'Будущее время · третье лицо, мужской род, единственное число',
        pielIdentifyPrompt: 'Какое время и грамматическое согласование обозначает эта форма пиэль?', pielTitle: 'УРОВЕНЬ 5 / ПИЭЛЬ', pielComplete: 'Все формы пиэль пройдены!', pielNoForms: 'Формы глаголов пиэль недоступны.'
    },
    tr: {
        pielFormNames: { pastWe: 'geçmiş · biz', presentHe: 'şimdiki zaman · eril tekil', futureHe: 'gelecek · o', futureYou: 'gelecek · sen', futureShe: 'gelecek · o' },
        pielSuccess: points => `Doğru! +${points} puan`, pielRetry: 'İyi deneme. Biçimi inceleyip devam et.',
        pielCorrectClassification: 'Sınıflandırma', pielRoot: 'Kök', pielAssistedPrompt: 'Kök ve dilbilgisi ipuçlarıyla fiili oluştur: Pi’el · geçmiş zaman · birinci çoğul kişi',
        pielPastFrame: 'אתמול ____', pielContextPrompt: 'Bağlama göre cümleyi tamamla:', pielIndependentPrompt: 'Anlam ve cümleye uygun İbranice fiili yaz:',
        pielPresentFrame: 'היום ____', pielFutureFrame: 'מחר ____', pielStageIdentify: '1. AŞAMA / ZAMANI VE ÖZNEYİ TANIMA', pielStageConstruct: '2. AŞAMA / PI’EL BİÇİMLERİNİ OLUŞTURMA',
        pielPresentCue: 'Şimdiki zaman · eril tekil',
        pielFutureCue: 'Gelecek zaman · üçüncü kişi, eril tekil',
        pielIdentifyPrompt: 'Bu Pi’el biçimi hangi zamanı ve dilbilgisel uyumu gösteriyor?', pielTitle: '5. SEVİYE / PI’EL', pielComplete: 'Pi’el biçimlerinin kapsamı tamamlandı!', pielNoForms: 'Kullanılabilir Pi’el fiil biçimi yok.'
    }
};

export const pielMessages = Object.fromEntries(Object.entries(translations).map(([code, local]) => [code, { ...shared, ...local }]));
