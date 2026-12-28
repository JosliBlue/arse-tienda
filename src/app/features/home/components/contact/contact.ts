import { Component } from '@angular/core';
import { SITE, whatsappUrl } from '@src/app/shared/config/site.config';
import { Info } from '@src/app/features/home/components/contact/info.interface';

@Component({
    selector: 'app-contact',
    imports: [],
    templateUrl: './contact.html',
    styles: ``,
})
export class Contact {
    infos: Info[] = [
        {
            id: 0,
            title: 'Ubicación',
            icon: 'icon-[tabler--map-pin]',
            subtitle: SITE.street,
            subsubtitle: 'A media cuadra de la casa del freno',
        },
        {
            id: 1,
            title: 'Contacto',
            icon: 'icon-[ic--outline-whatsapp]',
            subtitle: SITE.phoneDisplay,
            link: whatsappUrl('Hola, quiero información sobre sus productos.'),
        },
        {
            id: 2,
            title: 'Redes Sociales',
            icon: 'icon-[ic--baseline-share]',
            subtitle: 'ArseAccesorios',
            subsubtitle: 'En facebook e Instagram',
        },
        {
            id: 3,
            title: 'Horarios',
            icon: 'icon-[mdi--clock-outline]',
            subtitle: 'Lun-Vie: 7am - 5pm',
            subsubtitle: 'Hacemos entregas en punto medio',
        },
    ];
}
