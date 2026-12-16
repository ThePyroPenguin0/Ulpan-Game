const strings={
en:{advancedBack:'Pyramid',advancedQuestion:'Question',advancedIdentify:'STAGE 1 / RECOGNIZE THE FORM',advancedConstruct:'STAGE 2 / BUILD AND TRANSFORM',advancedTitle6:'LEVEL 6 / PU’AL',advancedTitle7:'LEVEL 7 / HITPA’EL',advancedIdentifyPrompt:'What does this form show?',advancedRetry:'Good try. Study the form, then continue.',advancedSuccess:n=>`Correct! +${n} points`,advancedClassification:'Form',advancedCorrect:'Correct answer',advancedNext:'Continue',advancedSubmit:'Submit',advancedClear:'Clear',advancedBackspace:'⌫',advancedSpace:'Space',advancedComplete6:'Pu’al coverage complete!',advancedComplete7:'Hitpa’el coverage complete!',advancedNoContent:'No curriculum forms are available.',advancedTranslations:'Meanings after your answer:',advancedRoot:'Root',advancedTransformation:'Root transformation',mechanicNames:{identify:'recognition',construct:'construction',transform:'transformation',compare:'binyan comparison'}},
de:{advancedBack:'Pyramide',advancedQuestion:'Frage',advancedIdentify:'STUFE 1 / FORM ERKENNEN',advancedConstruct:'STUFE 2 / BILDEN UND UMWANDELN',advancedTitle6:'LEVEL 6 / PU’AL',advancedTitle7:'LEVEL 7 / HITPA’EL',advancedIdentifyPrompt:'Was zeigt diese Form?',advancedRetry:'Guter Versuch. Sieh dir die Form an und fahre fort.',advancedSuccess:n=>`Richtig! +${n} Punkte`,advancedClassification:'Form',advancedCorrect:'Richtige Antwort',advancedNext:'Weiter',advancedSubmit:'Prüfen',advancedClear:'Löschen',advancedBackspace:'⌫',advancedSpace:'Leerzeichen',advancedComplete6:'Pu’al-Abdeckung abgeschlossen!',advancedComplete7:'Hitpa’el-Abdeckung abgeschlossen!',advancedNoContent:'Keine Lehrplanformen verfügbar.',advancedTranslations:'Bedeutungen nach deiner Antwort:',advancedRoot:'Wurzel',advancedTransformation:'Wurzelumwandlung',mechanicNames:{identify:'Erkennung',construct:'Bildung',transform:'Umwandlung',compare:'Binyanvergleich'}},
es:{advancedBack:'Pirámide',advancedQuestion:'Pregunta',advancedIdentify:'ETAPA 1 / RECONOCER LA FORMA',advancedConstruct:'ETAPA 2 / FORMAR Y TRANSFORMAR',advancedTitle6:'NIVEL 6 / PU’AL',advancedTitle7:'NIVEL 7 / HITPA’EL',advancedIdentifyPrompt:'¿Qué muestra esta forma?',advancedRetry:'Buen intento. Repasa la forma y continúa.',advancedSuccess:n=>`¡Correcto! +${n} puntos`,advancedClassification:'Forma',advancedCorrect:'Respuesta correcta',advancedNext:'Continuar',advancedSubmit:'Enviar',advancedClear:'Borrar',advancedBackspace:'⌫',advancedSpace:'Espacio',advancedComplete6:'¡Cobertura de Pu’al completada!',advancedComplete7:'¡Cobertura de Hitpa’el completada!',advancedNoContent:'No hay formas curriculares disponibles.',advancedTranslations:'Significados después de responder:',advancedRoot:'Raíz',advancedTransformation:'Transformación de raíz',mechanicNames:{identify:'reconocimiento',construct:'construcción',transform:'transformación',compare:'comparación de binyanim'}},
ru:{advancedBack:'Пирамида',advancedQuestion:'Вопрос',advancedIdentify:'ЭТАП 1 / ОПРЕДЕЛИТЕ ФОРМУ',advancedConstruct:'ЭТАП 2 / СОСТАВЬТЕ И ИЗМЕНИТЕ ФОРМУ',advancedTitle6:'УРОВЕНЬ 6 / ПУАЛЬ',advancedTitle7:'УРОВЕНЬ 7 / ХИТПАЭЛЬ',advancedIdentifyPrompt:'Что показывает эта форма?',advancedRetry:'Хорошая попытка. Изучите форму и продолжайте.',advancedSuccess:n=>`Верно! +${n} очков`,advancedClassification:'Форма',advancedCorrect:'Правильный ответ',advancedNext:'Продолжить',advancedSubmit:'Ответить',advancedClear:'Очистить',advancedBackspace:'⌫',advancedSpace:'Пробел',advancedComplete6:'Материал Пуа́ль пройден!',advancedComplete7:'Материал Хитпаэ́ль пройден!',advancedNoContent:'Нет доступных форм из учебной программы.',advancedTranslations:'Значения после ответа:',advancedRoot:'Корень',advancedTransformation:'Преобразование корня',mechanicNames:{identify:'узнавание',construct:'построение',transform:'преобразование',compare:'сравнение биньянов'}},
tr:{advancedBack:'Piramit',advancedQuestion:'Soru',advancedIdentify:'AŞAMA 1 / BİÇİMİ TANI',advancedConstruct:'AŞAMA 2 / OLUŞTUR VE DÖNÜŞTÜR',advancedTitle6:'SEVİYE 6 / PU’AL',advancedTitle7:'SEVİYE 7 / HITPA’EL',advancedIdentifyPrompt:'Bu biçim neyi gösteriyor?',advancedRetry:'İyi deneme. Biçimi inceleyip devam et.',advancedSuccess:n=>`Doğru! +${n} puan`,advancedClassification:'Biçim',advancedCorrect:'Doğru cevap',advancedNext:'Devam et',advancedSubmit:'Gönder',advancedClear:'Temizle',advancedBackspace:'⌫',advancedSpace:'Boşluk',advancedComplete6:'Pu’al kapsamı tamamlandı!',advancedComplete7:'Hitpa’el kapsamı tamamlandı!',advancedNoContent:'Müfredatta kullanılabilir biçim yok.',advancedTranslations:'Yanıttan sonra anlamlar:',advancedRoot:'Kök',advancedTransformation:'Kök dönüşümü',mechanicNames:{identify:'tanıma',construct:'oluşturma',transform:'dönüştürme',compare:'binyan karşılaştırması'}}
};
const binyanLabels={
    en:['Which binyan does this word belong to?','Pi’el','Pu’al','Hitpa’el'],
    de:['Zu welchem Binyan gehört dieses Wort?','Pi’el','Pu’al','Hitpa’el'],
    es:['¿A qué binyán pertenece esta palabra?','Pi’el','Pu’al','Hitpa’el'],
    ru:['К какому биньяну относится это слово?','Пиэль','Пуаль','Хитпаэль'],
    tr:['Bu sözcük hangi binyana ait?','Pi’el','Pu’al','Hitpa’el']
};
for(const [code,[prompt,piel,pual,hitpael]] of Object.entries(binyanLabels)){
    strings[code].advancedIdentifyBinyan=prompt;
    strings[code].advancedBinyanNames={piel,pual,hitpael};
}
const buildBinyan = {
    en: (b, f) => `Write the ${b} form · ${f}`,
    de: (b, f) => `Bilde die ${b}-Form · ${f}`,
    es: (b, f) => `Escribe la forma de ${b} · ${f}`,
    ru: (b, f) => `Напишите форму ${b} · ${f}`,
    tr: (b, f) => `${b} biçimini yaz · ${f}`
};
for(const code of Object.keys(strings)) strings[code].advancedBuildBinyan=buildBinyan[code];
const reviewTitles={
    en:['Binyanim review','Pi’el, Pu’al and Hitpa’el','LEVEL 7 / PI’EL · PU’AL · HITPA’EL','Binyanim review complete!'],
    de:['Binyanim-Wiederholung','Pi’el, Pu’al und Hitpa’el','LEVEL 7 / PI’EL · PU’AL · HITPA’EL','Binyanim-Wiederholung abgeschlossen!'],
    es:['Repaso de binyanim','Pi’el, Pu’al y Hitpa’el','NIVEL 7 / PI’EL · PU’AL · HITPA’EL','¡Repaso de binyanim completado!'],
    ru:['Повторение биньянов','Пиэль, Пуаль и Хитпаэль','УРОВЕНЬ 7 / ПИЭЛЬ · ПУАЛЬ · ХИТПАЭЛЬ','Повторение биньянов завершено!'],
    tr:['Binyan tekrarı','Pi’el, Pu’al ve Hitpa’el','SEVİYE 7 / PI’EL · PU’AL · HITPA’EL','Binyan tekrarı tamamlandı!']
};
for(const [code,[short,title,heading,complete]] of Object.entries(reviewTitles)){
    strings[code].levels={7:{short,title}};
    strings[code].advancedTitle7=heading;
    strings[code].advancedComplete7=complete;
}
export const advancedBinyanMessages=strings;
