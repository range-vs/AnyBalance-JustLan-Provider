/**
Провайдер AnyBalance (http://any-balance-providers.googlecode.com)
*/

var g_headers = {
	'Accept':'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8',
	'Accept-Charset':'windows-1251,utf-8;q=0.7,*;q=0.3',
	'Accept-Language':'ru-RU,ru;q=0.8,en-US;q=0.6,en;q=0.4',
	'Connection':'keep-alive',
	'User-Agent':'Mozilla/5.0 (BlackBerry; U; BlackBerry 9900; en-US) AppleWebKit/534.11+ (KHTML, like Gecko) Version/7.0.0.187 Mobile Safari/534.11+'
};

function addPrefixAccNum(val) {
    return 'Лицевой счёт №' + parseBalance(val);
}

function htmlEntityDecode(str) {
    return str.replace(/&nbsp;/g, ' ')
              .replace(/&amp;/g, '&')
              .replace(/&quot;/g, '"')
              .replace(/&lt;/g, '<')
              .replace(/&gt;/g, '>');
}

function main(){
    var prefs = AnyBalance.getPreferences();
    var baseurl = 'https://lk.justlan.ru/';
    AnyBalance.setDefaultCharset('utf-8'); 
	
    var html = AnyBalance.requestGet(baseurl + 'login', g_headers);
	
	html = AnyBalance.requestPost(baseurl + 'login', {
        'b_auth[login]':prefs.login,
        'b_auth[password]':prefs.password,
        'b_auth[submit]':'Войти в кабинет'
    }, addHeaders({Referer: baseurl + 'login'})); 
	
    if(!/\/Logout/i.test(html)){
        var error = getParam(html, null, null, /Обнаружены ошибки:<\/p><ul><li>(.*?)<\//i, replaceTagsAndSpaces, html_entity_decode);
        if(error)
            throw new AnyBalance.Error(error);
        throw new AnyBalance.Error('Не удалось зайти в личный кабинет. Сайт изменен?');
    }
	
	html = AnyBalance.requestGet(baseurl + 'account', g_headers);
	
    var result = {success: true};
	html = html.replace(/&nbsp;/g, ' ')
           .replace(/&ensp;/g, ' ')
           .replace(/&emsp;/g, ' ');
	var licBlock = getParam(html, null, null, /Лицевой\s*счет:[\s\S]*?<\/span>/i);
	getParam(licBlock, result, 'acc-num', /(\d+)/, null, addPrefixAccNum);
	getParam(html, result, 'balance', /БАЛАНС(?:[\s\S]*?)<span[^>]*>([\d.,]+)<\/span>/i, null, parseBalance);
	var servicesBlock = getParam(html, null, null, /<div[^>]+id=["']maininfo["'][^>]*>([\s\S]*?)<\/div>/i);
	AnyBalance.trace('servicesBlock: ' + servicesBlock);
	if (servicesBlock) {
		var matches = servicesBlock.match(/<span[^>]*>([\s\S]*?)<\/span>/gi);
		AnyBalance.trace('servicesBlock matches: ' + matches);
		if (matches) {
			var services = matches.map(function(m) {
				return m
					.replace('<span> ', '')                    
					.replace('</span>', ' ') 
					.trim();
			}).filter(Boolean).join(', ');
			AnyBalance.trace('servicesBlock matches 2: ' + services);
			result.__tariff = services;
		} else {
			AnyBalance.trace('Не нашли <span> в servicesBlock');
		}
	} else {
		AnyBalance.trace('Не нашли блок maininfo');
	}
	var abonBlock = getParam(html, null, null, /Ежемесячная\s*плата:[\s\S]*?<\/span>/i);
	var abon = getParam(abonBlock, result, 'abon', /(\d+)/, null, parseBalance);

	var discountBlock = getParam(html, null, null, /<h5>\s*СКИДКА\s*<br>\s*<span[^>]*>(\d+)<\/span>/i);
	var discountPercent = parseBalance(discountBlock);
	result.discountPercent = discountPercent;

	if (isFinite(abon) && isFinite(discountPercent)) {
    	var discountSum = abon - (abon * (discountPercent / 100));
    	result.discountValue = "Абон. плата со скидкой: " + (Math.round(discountSum * 100) / 100).toString() + " р";
	}

    // if(isAvailable('traf_income','traf_outgoing')){
	// 	html = AnyBalance.requestGet(baseurl + 'traffic', g_headers);
	// 	var table = getParam(html, null, null, /(<table[^>]*inline[\s\S]*?<\/table>)/i);
	// 	if(table){
	// 		// Получаем все ряды из таблицы
	// 		var Rows = sumParam(table, null, null, /(<td[^>]*center[\s\S]*?<\/tr>)/ig, null, html_entity_decode, null);
	// 		if(Rows && Rows.length > 0){
	// 			getParam(Rows[Rows.length-1], result, 'traf_income', /(?:[\s\S]*?<td[^>]*>){2}([\s\S]*?)<\/td>/i, replaceTagsAndSpaces, parseTrafficKb);
	// 			getParam(Rows[Rows.length-1], result, 'traf_outgoing', /(?:[\s\S]*?<td[^>]*>){3}([\s\S]*?)<\/td>/i, replaceTagsAndSpaces, parseTrafficKb);
	// 		}
	// 	}
	// 	else
	// 		AnyBalance.trace('Не удалось найти таблицу с трафиком, сайт изменился?');
	// }
    AnyBalance.setResult(result);
}

function parseTrafficKb(text){
    return parseTrafficEx(text, 1024, 2, 'kb');
}