import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { provideRouter } from '@angular/router';
import { Publico } from './publico';

describe('Publico', () => {
  it('mostra só unidade e nomes, sem login', () => {
    TestBed.configureTestingModule({
      imports: [Publico],
      providers: [provideHttpClient(), provideHttpClientTesting(), provideRouter([])]
    });
    const fixture = TestBed.createComponent(Publico);
    fixture.detectChanges();
    const http = TestBed.inject(HttpTestingController);
    const req = http.expectOne('/api/publico/escolhidas');
    expect(req.request.headers.has('Authorization')).toBe(false);
    req.flush([{ id: 1, unidade: 'Barreira', departamento: 'DPI', vagas: 4, nomes: ['Ana Silva', 'Bruno Lima'] }]);
    fixture.detectChanges();
    const texto: string = fixture.nativeElement.textContent;
    expect(texto).toContain('Barreira');
    expect(texto).toContain('Ana Silva');
    expect(texto).toContain('2/4');
    expect(texto).toContain('Fazer login');
    fixture.destroy();
  });
});
